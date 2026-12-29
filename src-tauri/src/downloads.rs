//! Offline copies: Audius tracks, fetched directly from their public stream, and
//! those of YouTube, YouTube Music and SoundCloud, fetched by yt-dlp.

use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    sync::{
        Arc, Mutex,
        atomic::{AtomicU64, Ordering},
    },
    time::{Duration, Instant},
};

use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::{
    io::AsyncWriteExt,
    sync::{Notify, Semaphore},
};

use crate::{
    m4a,
    providers::{join_tags, locate_download},
    storage::{read_json, write_json},
    ytdlp::YtDlp,
};

pub const AUDIUS_API: &str = "https://api.audius.co/v1/tracks";

/// Enough for hours of audio on a slow connection.
const YTDLP_TIMEOUT: Duration = Duration::from_secs(3 * 3600);
/// Each one is a Python program; the others wait for their turn.
const YTDLP_AT_ONCE: usize = 2;
/// The HLS audio of YouTube does not tell its size, but is always about 130 kbps.
const TYPICAL_BYTES_PER_SECOND: f64 = 16_300.0;

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadedTrack {
    id: String,
    source: String,
    title: String,
    artist: String,
    /// This and the genre are missing in downloads made by older versions.
    album: Option<String>,
    genre: Option<String>,
    duration: f64,
    artwork: Option<String>,
    permalink: Option<String>,
    downloadable: bool,
    path: String,
    cover_path: Option<String>,
    size: u64,
}

/// What the search told about a track, which is better than what yt-dlp finds in
/// the page. It is only shown, so it is not checked. Audius tells it again.
#[derive(Deserialize)]
pub struct Details {
    title: String,
    artist: String,
    album: Option<String>,
    genre: Option<String>,
    duration: f64,
    artwork: Option<String>,
    permalink: Option<String>,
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
    access: Option<ApiAccess>,
    artwork: Option<HashMap<String, serde_json::Value>>,
    user: ApiUser,
}

#[derive(Deserialize)]
struct ApiAccess {
    #[serde(default)]
    stream: bool,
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
    /// Unfinished yt-dlp downloads, each in a folder of its own.
    incoming: PathBuf,
    last_incoming: AtomicU64,
    ytdlp_slots: Semaphore,
    index_path: PathBuf,
    index: Mutex<Vec<DownloadedTrack>>,
    /// Notified to cancel.
    active: Mutex<HashMap<String, Arc<Notify>>>,
    client: Client,
}

impl Downloads {
    pub fn open(data_dir: &Path) -> Result<Self, Box<dyn std::error::Error>> {
        let default_dir = data_dir.join("downloads");
        std::fs::create_dir_all(&default_dir)?;
        // Left by a previous run that was closed in the middle.
        let incoming = data_dir.join("incoming");
        let _ = std::fs::remove_dir_all(&incoming);
        let index_path = data_dir.join("downloads.json");
        let index = read_json(&index_path);
        Ok(Self {
            default_dir,
            custom_dir: Mutex::default(),
            incoming,
            last_incoming: AtomicU64::default(),
            ytdlp_slots: Semaphore::new(YTDLP_AT_ONCE),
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

    /// The folder for new tracks, created if needed.
    async fn ready_dir(&self) -> Result<PathBuf, String> {
        let dir = self.dir();
        tokio::fs::create_dir_all(&dir)
            .await
            .map_err(|e| format!("A pasta de downloads não está disponível: {e}"))?;
        Ok(dir)
    }

    async fn fetch_audius(
        &self,
        app: &AppHandle,
        id: &str,
        key: &str,
    ) -> Result<DownloadedTrack, String> {
        // Paid tracks are refused. Checked against the server rather than trusting the UI.
        let track = self
            .client
            .get(format!("{AUDIUS_API}/{key}"))
            .send()
            .await
            .and_then(|r| r.error_for_status())
            .map_err(describe)?
            .json::<ApiResponse>()
            .await
            .map_err(describe)?
            .data;
        if !track.access.is_some_and(|a| a.stream) {
            return Err("Esta faixa não é gratuita no Audius".into());
        }

        let mut response = self
            .client
            .get(format!("{AUDIUS_API}/{key}/stream"))
            .send()
            .await
            .and_then(|r| r.error_for_status())
            .map_err(describe)?;
        let total = response.content_length();
        let dir = self.ready_dir().await?;
        let target = dir.join(format!("{key}.mp3"));
        let partial = Temporary(dir.join(format!("{key}.part")));

        let size = async {
            let mut file = tokio::fs::File::create(&partial.0)
                .await
                .map_err(|e| e.to_string())?;
            let mut received = 0_u64;
            let mut reported = Instant::now();
            while let Some(chunk) = response.chunk().await.map_err(describe)? {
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
            tokio::fs::rename(&partial.0, &target)
                .await
                .map_err(|e| e.to_string())?;
            Ok::<_, String>(received)
        }
        .await?;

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
            album: None,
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

    /// Saves the audio of a track in `dir`, named after its id. Also returns what
    /// yt-dlp tells about it.
    pub async fn fetch_audio(
        &self,
        app: &AppHandle,
        id: &str,
        duration: f64,
        dir: &Path,
    ) -> Result<(Saved, Value), String> {
        let (page, format) = locate_download(id).ok_or("Identificador de faixa inválido")?;
        let _slot = self
            .ytdlp_slots
            .acquire()
            .await
            .map_err(|e| e.to_string())?;
        let number = self.last_incoming.fetch_add(1, Ordering::Relaxed);
        let incoming = Temporary(self.incoming.join(number.to_string()));
        tokio::fs::create_dir_all(&incoming.0)
            .await
            .map_err(|e| e.to_string())?;

        // In a template, "%" starts a field.
        let folder = incoming.0.to_string_lossy().replace('%', "%%");
        let template = Path::new(&folder).join("audio.%(ext)s");
        let template = template.to_string_lossy();
        let args = [
            "--no-playlist",
            "--no-mtime",
            // Would need ffmpeg, and what it fixes is done by `m4a::repack`.
            "--fixup",
            "never",
            // Pieces of an HLS stream at once. A missing one must not go unnoticed.
            "-N",
            "4",
            "--abort-on-unavailable-fragments",
            "--write-info-json",
            "-f",
            format,
            "-o",
            &template,
            "--",
            &page,
        ];
        let ytdlp = app.state::<YtDlp>();
        tokio::select! {
            result = ytdlp.run(&args, YTDLP_TIMEOUT) => result.map(|_| ())?,
            () = report_progress(app, id, &incoming.0, duration) => {}
        }

        let audio = find_audio(&incoming.0).ok_or("O yt-dlp não encontrou o áudio")?;
        let info = read_info(&incoming.0).unwrap_or_default();
        let dir = dir.to_owned();
        let name = file_stem(id);
        let saved = tauri::async_runtime::spawn_blocking(move || save_audio(&audio, &dir, &name))
            .await
            .map_err(|e| e.to_string())?
            .map_err(|e| format!("Não foi possível salvar a faixa: {e}"))?;
        Ok((saved, info))
    }

    async fn fetch_with_ytdlp(
        &self,
        app: &AppHandle,
        id: &str,
        details: Details,
    ) -> Result<DownloadedTrack, String> {
        let dir = self.ready_dir().await?;
        let (saved, info) = self.fetch_audio(app, id, details.duration, &dir).await?;
        let cover_path = match &details.artwork {
            Some(url) if url.starts_with("https://") => self.fetch_cover(url, &file_stem(id)).await,
            _ => None,
        };
        let (source, _) = id.split_once(':').unwrap_or_default();
        Ok(DownloadedTrack {
            id: id.to_owned(),
            source: source.to_owned(),
            title: details.title,
            artist: details.artist,
            album: details.album,
            genre: details
                .genre
                .filter(|g| !g.is_empty())
                .or_else(|| Some(join_tags(&info["tags"]))),
            duration: saved.duration.unwrap_or(details.duration),
            artwork: details.artwork,
            permalink: details.permalink,
            downloadable: true,
            path: saved.path.to_string_lossy().into_owned(),
            cover_path,
            size: saved.size,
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

/// Unfinished file or folder, deleted at the end, also when the download is
/// cancelled. After a success there may be nothing left to delete.
pub struct Temporary(pub PathBuf);

impl Temporary {
    fn delete(path: &Path) -> bool {
        let result = if path.is_dir() {
            std::fs::remove_dir_all(path)
        } else {
            std::fs::remove_file(path)
        };
        result.is_ok() || !path.exists()
    }
}

impl Drop for Temporary {
    fn drop(&mut self) {
        if Self::delete(&self.0) {
            return;
        }
        // After a cancellation, whoever was writing takes a moment to let go.
        let path = std::mem::take(&mut self.0);
        tauri::async_runtime::spawn(async move {
            for _ in 0..20 {
                tokio::time::sleep(Duration::from_millis(500)).await;
                if Self::delete(&path) {
                    return;
                }
            }
        });
    }
}

/// yt-dlp only answers at the end, so its progress is read from the disk.
/// Never returns.
async fn report_progress(app: &AppHandle, id: &str, folder: &Path, duration: f64) {
    let mut total = None;
    loop {
        tokio::time::sleep(Duration::from_millis(300)).await;
        // The information is written before the audio.
        if total.is_none() {
            total = read_info(folder).map(|info| expected_size(&info, duration));
        }
        let Some(expected) = total else { continue };
        let received = audio_size(folder);
        // The size may be an estimate, and only the end is 100%.
        let ceiling = expected / 100 * 99;
        let _ = app.emit(
            "download-progress",
            Progress {
                id,
                received: received.min(ceiling),
                total: Some(expected).filter(|total| *total > 0),
            },
        );
    }
}

fn expected_size(info: &Value, duration: f64) -> u64 {
    info["filesize"]
        .as_f64()
        .or_else(|| info["filesize_approx"].as_f64())
        .unwrap_or_else(|| info["duration"].as_f64().unwrap_or(duration) * TYPICAL_BYTES_PER_SECOND)
        as u64
}

fn is_info(path: &Path) -> bool {
    path.extension().is_some_and(|e| e == "json")
}

fn files(folder: &Path) -> impl Iterator<Item = PathBuf> {
    let entries = std::fs::read_dir(folder).into_iter().flatten().flatten();
    entries.map(|entry| entry.path())
}

/// `None` while the file does not exist or is still being written.
fn read_info(folder: &Path) -> Option<Value> {
    let path = files(folder).find(|path| is_info(path))?;
    serde_json::from_slice(&std::fs::read(path).ok()?).ok()
}

/// Includes the pieces that were not joined yet.
fn audio_size(folder: &Path) -> u64 {
    files(folder)
        .filter(|path| !is_info(path))
        .filter_map(|path| path.metadata().ok())
        .map(|meta| meta.len())
        .sum()
}

fn find_audio(folder: &Path) -> Option<PathBuf> {
    files(folder).find(|path| {
        path.file_stem().is_some_and(|stem| stem == "audio")
            && path.extension().is_some_and(|e| e != "part" && e != "ytdl")
    })
}

pub struct Saved {
    path: PathBuf,
    /// Known when the audio had to be repacked.
    duration: Option<f64>,
    size: u64,
}

/// Moves finished audio to its folder, which may be on another drive.
fn save_audio(audio: &Path, dir: &Path, name: &str) -> std::io::Result<Saved> {
    let partial = Temporary(dir.join(format!("{name}.part")));
    let duration = m4a::repack(audio, &partial.0)?;
    let extension = if duration.is_some() {
        "m4a".into()
    } else {
        std::fs::copy(audio, &partial.0)?;
        audio.extension().unwrap_or_default().to_string_lossy()
    };
    let path = dir.join(format!("{name}.{extension}"));
    std::fs::rename(&partial.0, &path)?;
    let size = path.metadata()?.len();
    Ok(Saved {
        path,
        duration,
        size,
    })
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

/// Name of the files of a track, without extension.
pub fn file_stem(id: &str) -> String {
    id.replace(':', "-")
}

/// Extracts the Audius key, which also becomes a file name.
pub fn audius_key(id: &str) -> Result<&str, String> {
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
    details: Details,
) -> Result<DownloadedTrack, String> {
    let cancelled = Arc::new(Notify::new());
    {
        let mut active = downloads.active.lock().unwrap();
        if active.contains_key(&id) {
            return Err("Download já em andamento".into());
        }
        active.insert(id.clone(), cancelled.clone());
        #[cfg(target_os = "android")]
        crate::updates::set_downloading(&app, true);
    }
    let fetch = async {
        if id.starts_with("audius:") {
            downloads.fetch_audius(&app, &id, audius_key(&id)?).await
        } else {
            downloads.fetch_with_ytdlp(&app, &id, details).await
        }
    };
    let result = tokio::select! {
        result = fetch => result,
        () = cancelled.notified() => Err("Download cancelado".into()),
    };
    {
        let mut active = downloads.active.lock().unwrap();
        active.remove(&id);
        #[cfg(target_os = "android")]
        crate::updates::set_downloading(&app, !active.is_empty());
    }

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
    if let Some(cancelled) = downloads.active.lock().unwrap().get(&id) {
        cancelled.notify_one();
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
    use super::*;

    #[test]
    fn reads_the_work_of_ytdlp() {
        let dir = std::env::temp_dir().join(format!("parrot-incoming-{}", std::process::id()));
        let incoming = Temporary(dir.join("incoming"));
        std::fs::create_dir_all(&incoming.0).unwrap();
        let write = |name: &str, content: &str| {
            std::fs::write(incoming.0.join(name), content).unwrap();
        };
        write("audio.info.json", "{\"filesize\":");
        assert!(read_info(&incoming.0).is_none(), "half written");
        write("audio.info.json", r#"{"filesize": 200, "duration": 10}"#);
        assert_eq!(expected_size(&read_info(&incoming.0).unwrap(), 0.0), 200);
        assert_eq!(expected_size(&Value::Null, 10.0), 163_000);

        write("audio.webm.part", "12345");
        write("audio.webm.part-Frag3", "678");
        assert_eq!(audio_size(&incoming.0), 8);
        assert_eq!(find_audio(&incoming.0), None);
        write("audio.webm", "not aac, so it is kept");
        let audio = find_audio(&incoming.0).unwrap();
        let saved = save_audio(&audio, &dir, "youtube-x").unwrap();
        assert_eq!(saved.path, dir.join("youtube-x.webm"));
        assert_eq!((saved.duration, saved.size), (None, 22));
        assert!(!dir.join("youtube-x.part").exists());

        drop(incoming);
        assert!(!dir.join("incoming").exists());
        std::fs::remove_dir_all(dir).unwrap();
    }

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
