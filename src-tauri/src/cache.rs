//! Remote tracks kept after being played, so that they are not streamed again.
//! Unlike a system cache nothing expires: only the user empties it.

use std::{
    collections::HashSet,
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
    time::Duration,
};

use reqwest::Client;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};
use tokio::io::AsyncWriteExt;

use crate::downloads::{AUDIUS_API, Downloads, Temporary, audius_key, describe, file_stem};

/// How often to see whether the device went to another network.
const NETWORK_TICK: Duration = Duration::from_secs(5);

const OTHER_NETWORK: &str = "O usuário não permite guardar músicas nesta rede";

/// What the device is connected to. Only told apart on Android.
#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Network {
    None,
    /// Also cable and anything else that is not mobile data.
    Wifi,
    Mobile,
}

/// Where the user lets tracks be kept.
#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Networks {
    Any,
    Wifi,
    Mobile,
}

impl Networks {
    fn accept(self, network: Network) -> bool {
        match self {
            Self::Any => network != Network::None,
            Self::Wifi => network == Network::Wifi,
            Self::Mobile => network == Network::Mobile,
        }
    }
}

#[cfg(target_os = "android")]
async fn current_network(app: &AppHandle) -> Network {
    app.state::<crate::player::Player>().network().await
}

/// Computers do not offer the choice.
#[cfg(desktop)]
async fn current_network(_app: &AppHandle) -> Network {
    Network::Wifi
}

/// Returns once the network in use is not one of those accepted.
async fn network_refused(app: &AppHandle, networks: Networks) {
    while networks.accept(current_network(app).await) {
        tokio::time::sleep(NETWORK_TICK).await;
    }
}

pub struct Cache {
    dir: PathBuf,
    /// Ids being fetched.
    active: Mutex<HashSet<String>>,
    client: Client,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct CachedTrack {
    id: String,
    path: String,
    size: u64,
}

impl Cache {
    pub fn open(data_dir: &Path) -> Result<Self, Box<dyn std::error::Error>> {
        let dir = data_dir.join("audio-cache");
        fs::create_dir_all(&dir)?;
        let cache = Self {
            dir,
            active: Mutex::default(),
            client: Client::builder()
                .connect_timeout(Duration::from_secs(15))
                .read_timeout(Duration::from_secs(30))
                .build()?,
        };
        // Left by a previous run that was closed in the middle.
        for path in cache.files().filter(|path| is_partial(path)) {
            let _ = fs::remove_file(path);
        }
        Ok(cache)
    }

    /// Lets the webview read the files.
    pub fn allow_files(&self, app: &AppHandle) -> tauri::Result<()> {
        app.asset_protocol_scope().allow_directory(&self.dir, false)
    }

    fn files(&self) -> impl Iterator<Item = PathBuf> {
        let entries = fs::read_dir(&self.dir).into_iter().flatten().flatten();
        entries.map(|entry| entry.path())
    }

    /// The folder is the index: a file only gets its final name when complete.
    fn list(&self) -> Vec<CachedTrack> {
        self.files()
            .filter(|path| !is_partial(path))
            .filter_map(|path| describe_file(&path))
            .collect()
    }

    fn find(&self, id: &str) -> Option<CachedTrack> {
        self.list().into_iter().find(|track| track.id == id)
    }

    async fn fetch_audius(&self, id: &str) -> Result<(), String> {
        let key = audius_key(id)?;
        let name = file_stem(id);
        // The server refuses the tracks that are not free to listen to.
        let mut response = self
            .client
            .get(format!("{AUDIUS_API}/{key}/stream"))
            .send()
            .await
            .and_then(|r| r.error_for_status())
            .map_err(describe)?;
        let partial = Temporary(self.dir.join(format!("{name}.part")));
        let mut file = tokio::fs::File::create(&partial.0)
            .await
            .map_err(|e| e.to_string())?;
        let mut received = 0;
        while let Some(chunk) = response.chunk().await.map_err(describe)? {
            file.write_all(&chunk).await.map_err(|e| e.to_string())?;
            received += chunk.len();
        }
        file.flush().await.map_err(|e| e.to_string())?;
        drop(file);
        if received == 0 {
            return Err("O servidor não enviou o áudio".into());
        }
        tokio::fs::rename(&partial.0, self.dir.join(format!("{name}.mp3")))
            .await
            .map_err(|e| e.to_string())
    }
}

fn is_partial(path: &Path) -> bool {
    path.extension().is_some_and(|e| e == "part")
}

fn describe_file(path: &Path) -> Option<CachedTrack> {
    // The reverse of `file_stem`; no source has a dash in its name.
    let (source, key) = path.file_stem()?.to_str()?.split_once('-')?;
    Some(CachedTrack {
        id: format!("{source}:{key}"),
        path: path.to_string_lossy().into_owned(),
        size: path.metadata().ok()?.len(),
    })
}

#[tauri::command]
pub fn list_cached(cache: State<'_, Cache>) -> Vec<CachedTrack> {
    cache.list()
}

/// Fetches the audio of a track, unless it is already there. Gives up when the
/// device is, or goes, on a network that the user did not accept.
#[tauri::command]
pub async fn cache_track(
    app: AppHandle,
    cache: State<'_, Cache>,
    downloads: State<'_, Downloads>,
    id: String,
    duration: f64,
    networks: Networks,
) -> Result<CachedTrack, String> {
    if let Some(track) = cache.find(&id) {
        return Ok(track);
    }
    if !networks.accept(current_network(&app).await) {
        return Err(OTHER_NETWORK.into());
    }
    if !cache.active.lock().unwrap().insert(id.clone()) {
        return Err("A faixa já está sendo guardada".into());
    }
    let fetch = async {
        if id.starts_with("audius:") {
            cache.fetch_audius(&id).await
        } else {
            let audio = downloads.fetch_audio(&app, &id, duration, &cache.dir);
            audio.await.map(|_| ())
        }
    };
    let result = tokio::select! {
        result = fetch => result,
        () = network_refused(&app, networks) => Err(OTHER_NETWORK.into()),
    };
    cache.active.lock().unwrap().remove(&id);
    result?;
    cache
        .find(&id)
        .ok_or_else(|| "A faixa não foi guardada".into())
}

/// Drops one file, as when it does not play.
#[tauri::command]
pub fn uncache_track(cache: State<'_, Cache>, id: String) -> Result<(), String> {
    match cache.find(&id) {
        Some(track) => fs::remove_file(track.path).map_err(|e| e.to_string()),
        None => Ok(()),
    }
}

/// Returns what could not be deleted, such as a file in use on Windows.
#[tauri::command]
pub fn clear_cache(cache: State<'_, Cache>) -> Vec<CachedTrack> {
    for track in cache.list() {
        if let Err(error) = fs::remove_file(&track.path) {
            eprintln!("could not delete {}: {error}", track.path);
        }
    }
    cache.list()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn respects_the_chosen_networks() {
        let accepted = |choice: &str| {
            let networks: Networks = serde_json::from_str(choice).unwrap();
            [Network::None, Network::Wifi, Network::Mobile].map(|n| networks.accept(n))
        };
        assert_eq!(accepted("\"any\""), [false, true, true]);
        assert_eq!(accepted("\"wifi\""), [false, true, false]);
        assert_eq!(accepted("\"mobile\""), [false, false, true]);
    }

    #[test]
    fn only_complete_files_count() {
        let dir = std::env::temp_dir().join(format!("parrot-cache-{}", std::process::id()));
        let cache = Cache::open(&dir).unwrap();
        // Keys of YouTube may have dashes, also at the start.
        for (id, extension) in [("audius:4zXvd", "mp3"), ("youtube:-a_b-c", "m4a")] {
            let file = format!("{}.{extension}", file_stem(id));
            fs::write(cache.dir.join(file), "audio").unwrap();
        }
        fs::write(cache.dir.join("audius-other.part"), "half").unwrap();
        assert_eq!(cache.list().len(), 2);

        let reopened = Cache::open(&dir).unwrap();
        assert_eq!(reopened.files().count(), 2);
        assert_eq!(reopened.find("audius:4zXvd").unwrap().size, 5);
        let youtube = reopened.find("youtube:-a_b-c").unwrap();
        assert!(youtube.path.ends_with("youtube--a_b-c.m4a"));
        assert_eq!(reopened.find("audius:other"), None);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    #[ignore = "needs network"]
    fn live_audius_track_is_kept() {
        let dir = std::env::temp_dir().join(format!("parrot-cache-net-{}", std::process::id()));
        let cache = Cache::open(&dir).unwrap();
        let id = tauri::async_runtime::block_on(async {
            let url = "https://api.audius.co/v1/tracks/trending?limit=1&time=week";
            let answer = cache.client.get(url).send().await.unwrap();
            let answer: serde_json::Value = answer.json().await.unwrap();
            let id = format!("audius:{}", answer["data"][0]["id"].as_str().unwrap());
            cache.fetch_audius(&id).await.unwrap();
            assert!(cache.fetch_audius("audius:doesnotexist").await.is_err());
            id
        });
        assert!(cache.find(&id).unwrap().size > 100_000);
        assert_eq!(cache.files().count(), 1);
        fs::remove_dir_all(dir).unwrap();
    }
}
