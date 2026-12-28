//! Offline copies of Audius tracks whose artists allow downloads.

use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering},
    },
    time::{Duration, Instant},
};

use reqwest::Client;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::io::AsyncWriteExt;

use crate::storage::{read_json, write_json};

const API: &str = "https://api.audius.co/v1/tracks";

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadedTrack {
    id: String,
    source: String,
    title: String,
    artist: String,
    /// Missing in downloads made by older versions.
    genre: Option<String>,
    duration: f64,
    artwork: Option<String>,
    permalink: Option<String>,
    downloadable: bool,
    path: String,
    cover_path: Option<String>,
    size: u64,
}

#[derive(Clone, Serialize)]
struct Progress<'a> {
    id: &'a str,
    received: u64,
    total: Option<u64>,
}

#[derive(Deserialize)]
struct ApiResponse {
    data: ApiTrack,
}

#[derive(Deserialize)]
struct ApiTrack {
    title: String,
    genre: Option<String>,
    tags: Option<String>,
    duration: f64,
    permalink: Option<String>,
    #[serde(default)]
    is_downloadable: bool,
    access: Option<ApiAccess>,
    artwork: Option<HashMap<String, serde_json::Value>>,
    user: ApiUser,
}

#[derive(Deserialize)]
struct ApiAccess {
    #[serde(default)]
    download: bool,
}

#[derive(Deserialize)]
struct ApiUser {
    name: String,
}

pub struct Downloads {
    /// Inside the app data directory. Covers always go here, so that they do
    /// not clutter a folder chosen by the user.
    default_dir: PathBuf,
    /// Where new tracks go, when the user chose a folder.
    custom_dir: Mutex<Option<PathBuf>>,
    index_path: PathBuf,
    index: Mutex<Vec<DownloadedTrack>>,
    active: Mutex<HashMap<String, Arc<AtomicBool>>>,
    client: Client,
}

impl Downloads {
    pub fn open(data_dir: &Path) -> Result<Self, Box<dyn std::error::Error>> {
        let default_dir = data_dir.join("downloads");
        std::fs::create_dir_all(&default_dir)?;
        let index_path = data_dir.join("downloads.json");
        let index = read_json(&index_path);
        Ok(Self {
            default_dir,
            custom_dir: Mutex::default(),
            index_path,
            index: Mutex::new(index),
            active: Mutex::default(),
            client: Client::builder()
                .connect_timeout(Duration::from_secs(15))
                .read_timeout(Duration::from_secs(30))
                .build()?,
        })
    }

    /// Where new tracks are saved.
    pub fn dir(&self) -> PathBuf {
        let custom = self.custom_dir.lock().unwrap();
        custom.as_ref().unwrap_or(&self.default_dir).clone()
    }

    /// Affects new downloads only; `None` goes back to the default folder.
    #[cfg(desktop)]
    pub fn set_dir(&self, dir: Option<PathBuf>) {
        *self.custom_dir.lock().unwrap() = dir;
    }

    /// Lets the webview read the tracks already saved. They may be spread over
    /// folders chosen at different times, which are not exposed as a whole.
    pub fn allow_files(&self, app: &AppHandle) -> tauri::Result<()> {
        let scope = app.asset_protocol_scope();
        scope.allow_directory(&self.default_dir, false)?;
        for track in self.index.lock().unwrap().iter() {
            if !Path::new(&track.path).starts_with(&self.default_dir) {
                scope.allow_file(&track.path)?;
            }
        }
        Ok(())
    }

    async fn fetch(
        &self,
        app: &AppHandle,
        id: &str,
        key: &str,
        cancelled: &AtomicBool,
    ) -> Result<DownloadedTrack, String> {
        // Permission is checked against the server rather than trusting the UI.
        let track = self
            .client
            .get(format!("{API}/{key}"))
            .send()
            .await
            .and_then(|r| r.error_for_status())
            .map_err(describe)?
            .json::<ApiResponse>()
            .await
            .map_err(describe)?
            .data;
        if !track.is_downloadable || !track.access.is_some_and(|a| a.download) {
            return Err("O artista não liberou o download desta faixa".into());
        }

        let mut response = self
            .client
            .get(format!("{API}/{key}/stream"))
            .send()
            .await
            .and_then(|r| r.error_for_status())
            .map_err(describe)?;
        let total = response.content_length();
        let dir = self.dir();
        tokio::fs::create_dir_all(&dir)
            .await
            .map_err(|e| format!("A pasta de downloads não está disponível: {e}"))?;
        let target = dir.join(format!("{key}.mp3"));
        let partial = dir.join(format!("{key}.part"));

        let written = async {
            let mut file = tokio::fs::File::create(&partial)
                .await
                .map_err(|e| e.to_string())?;
            let mut received = 0_u64;
            let mut reported = Instant::now();
            while let Some(chunk) = response.chunk().await.map_err(describe)? {
                if cancelled.load(Ordering::Relaxed) {
                    return Err("Download cancelado".to_string());
                }
                file.write_all(&chunk).await.map_err(|e| e.to_string())?;
                received += chunk.len() as u64;
                if reported.elapsed() >= Duration::from_millis(150) {
                    reported = Instant::now();
                    let _ = app.emit(
                        "download-progress",
                        Progress {
                            id,
                            received,
                            total,
                        },
                    );
                }
            }
            file.flush().await.map_err(|e| e.to_string())?;
            drop(file);
            tokio::fs::rename(&partial, &target)
                .await
                .map_err(|e| e.to_string())?;
            Ok(received)
        }
        .await;
        let size = match written {
            Ok(size) => size,
            Err(error) => {
                let _ = tokio::fs::remove_file(&partial).await;
                return Err(error);
            }
        };

        let artwork = track
            .artwork
            .as_ref()
            .and_then(|a| a.get("480x480"))
            .and_then(|v| v.as_str())
            .map(str::to_owned);
        // A missing cover must not fail the download.
        let cover_path = match &artwork {
            Some(url) => self.fetch_cover(url, key).await,
            None => None,
        };

        let genre: Vec<_> = [track.genre, track.tags].into_iter().flatten().collect();

        Ok(DownloadedTrack {
            id: id.to_owned(),
            source: "audius".into(),
            title: track.title,
            artist: track.user.name,
            genre: Some(genre.join(", ")),
            duration: track.duration,
            artwork,
            permalink: track.permalink,
            downloadable: true,
            path: target.to_string_lossy().into_owned(),
            cover_path,
            size,
        })
    }

    async fn fetch_cover(&self, url: &str, key: &str) -> Option<String> {
        let response = self.client.get(url).send().await.ok()?;
        let bytes = response.error_for_status().ok()?.bytes().await.ok()?;
        let target = self.default_dir.join(format!("{key}.jpg"));
        tokio::fs::write(&target, &bytes).await.ok()?;
        Some(target.to_string_lossy().into_owned())
    }
}

pub fn describe(error: reqwest::Error) -> String {
    if error.is_connect() || error.is_timeout() {
        "Sem conexão com o servidor".into()
    } else if let Some(status) = error.status() {
        format!("O servidor respondeu {status}")
    } else {
        format!("Falha de rede: {}", error.without_url())
    }
}

/// Extracts the Audius key, which also becomes a file name.
fn audius_key(id: &str) -> Result<&str, String> {
    id.strip_prefix("audius:")
        .filter(|k| !k.is_empty() && k.chars().all(|c| c.is_ascii_alphanumeric()))
        .ok_or_else(|| "Identificador de faixa inválido".into())
}

#[tauri::command]
pub fn list_downloads(downloads: State<'_, Downloads>) -> Vec<DownloadedTrack> {
    let index = downloads.index.lock().unwrap();
    // Files may have been deleted outside the app, or be on a drive that is
    // unplugged. The index keeps them in case they come back.
    index
        .iter()
        .filter(|t| Path::new(&t.path).exists())
        .cloned()
        .collect()
}

#[tauri::command]
pub async fn download_track(
    app: AppHandle,
    downloads: State<'_, Downloads>,
    id: String,
) -> Result<DownloadedTrack, String> {
    let key = audius_key(&id)?;
    let cancelled = Arc::new(AtomicBool::new(false));
    {
        let mut active = downloads.active.lock().unwrap();
        if active.contains_key(&id) {
            return Err("Download já em andamento".into());
        }
        active.insert(id.clone(), cancelled.clone());
    }
    let result = downloads.fetch(&app, &id, key, &cancelled).await;
    downloads.active.lock().unwrap().remove(&id);

    let track = result?;
    app.asset_protocol_scope()
        .allow_file(&track.path)
        .map_err(|e| e.to_string())?;
    let mut index = downloads.index.lock().unwrap();
    index.retain(|t| t.id != id);
    index.insert(0, track.clone());
    write_json(&downloads.index_path, &*index)?;
    Ok(track)
}

#[tauri::command]
pub fn cancel_download(downloads: State<'_, Downloads>, id: String) {
    if let Some(flag) = downloads.active.lock().unwrap().get(&id) {
        flag.store(true, Ordering::Relaxed);
    }
}

#[tauri::command]
pub fn remove_download(downloads: State<'_, Downloads>, id: String) -> Result<(), String> {
    let mut index = downloads.index.lock().unwrap();
    // The download folder may have changed since, so trust the saved path.
    let Some(track) = index.iter().find(|t| t.id == id) else {
        return Ok(());
    };
    match std::fs::remove_file(&track.path) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => return Err(e.to_string()),
        _ => {}
    }
    if let Some(cover) = &track.cover_path {
        let _ = std::fs::remove_file(cover);
    }
    index.retain(|t| t.id != id);
    write_json(&downloads.index_path, &*index)
}

#[cfg(test)]
mod tests {
    use super::audius_key;

    #[test]
    fn rejects_ids_that_could_escape_the_folder() {
        assert_eq!(audius_key("audius:4zXvd"), Ok("4zXvd"));
        for bad in [
            "4zXvd",
            "audius:",
            "audius:../x",
            "audius:a\\b",
            "local:abc",
        ] {
            assert!(audius_key(bad).is_err(), "{bad}");
        }
    }
}
