//! Search and playback for YouTube, YouTube Music and SoundCloud.

use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use reqwest::{Client, StatusCode};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tauri::{AppHandle, Manager, State, ipc::Channel};
use tokio::sync::Notify;

use crate::{downloads::describe, ytdlp::YtDlp};

const SEARCH_TIMEOUT: Duration = Duration::from_secs(45);
const RESOLVE_TIMEOUT: Duration = Duration::from_secs(60);
/// Links about to expire are not reused.
const EXPIRY_MARGIN: u64 = 600;

const MUSIC_SEARCH: &str = "https://music.youtube.com/youtubei/v1/search?prettyPrint=false";
/// Restricts a YouTube Music search to songs.
const SONGS_ONLY: &str = "EgWKAQIIAWoKEAkQBRAKEAMQBA==";

const SOUNDCLOUD: &str = "https://soundcloud.com";
const SOUNDCLOUD_SEARCH: &str = "https://api-v2.soundcloud.com/search/tracks";

/// AAC first, because every system webview decodes it.
#[cfg(desktop)]
const YOUTUBE_FORMAT: &str = "ba[ext=m4a][protocol=https]/ba[protocol=https]";
#[cfg(target_os = "android")]
const YOUTUBE_FORMAT: &str = YOUTUBE_WHOLE;
/// To get the whole file, HLS first: about a third of the plain addresses stop
/// with a 403 after the first megabyte, or right away when asked for all of it,
/// as ExoPlayer and downloads do.
const YOUTUBE_WHOLE: &str = "ba[protocol^=m3u8]/ba[ext=m4a][protocol=https]/ba[protocol=https]";
/// A single file when there is one, otherwise HLS. Previews of paid tracks are
/// refused rather than played as if they were the full track.
const SOUNDCLOUD_FORMAT: &str = "ba[protocol=https][format_id!*=preview]\
    /ba[protocol=http][format_id!*=preview]\
    /ba[protocol^=m3u8][format_id!*=preview]";

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Provider {
    Youtube,
    Ytmusic,
    Soundcloud,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct RemoteTrack {
    id: String,
    source: Provider,
    title: String,
    artist: String,
    album: Option<String>,
    /// Only SoundCloud tells it in a search.
    genre: Option<String>,
    duration: f64,
    artwork: Option<String>,
    permalink: Option<String>,
}

#[derive(Clone, Serialize)]
pub struct Stream {
    url: String,
    hls: bool,
    /// Those of the page, separated by commas; they often name the genre.
    tags: String,
    #[serde(skip)]
    expires: u64,
}

/// Locked while resolving, so that simultaneous requests share one run.
type Slot = Arc<tokio::sync::Mutex<Option<Stream>>>;

pub struct Providers {
    client: Client,
    streams: Mutex<HashMap<String, Slot>>,
    /// Key that the SoundCloud site gives to its visitors; changes now and then.
    soundcloud_key: Mutex<Option<String>>,
    /// Signalled by each search to stop the previous one.
    superseded: Notify,
}

impl Providers {
    pub fn new() -> Result<Self, reqwest::Error> {
        Ok(Self {
            client: Client::builder()
                .connect_timeout(Duration::from_secs(15))
                .read_timeout(Duration::from_secs(20))
                .build()?,
            streams: Mutex::default(),
            soundcloud_key: Mutex::default(),
            superseded: Notify::new(),
        })
    }

    async fn search_music(&self, query: &str) -> Result<Vec<RemoteTrack>, String> {
        let body = json!({
            "context": { "client": {
                "clientName": "WEB_REMIX",
                "clientVersion": "1.20261201.01.00",
                "hl": "pt",
                "gl": "BR",
            }},
            "query": query,
            "params": SONGS_ONLY,
        });
        let response: Value = self
            .client
            .post(MUSIC_SEARCH)
            .header("Origin", "https://music.youtube.com")
            .json(&body)
            .send()
            .await
            .and_then(|r| r.error_for_status())
            .map_err(describe)?
            .json()
            .await
            .map_err(describe)?;
        let mut tracks = Vec::new();
        collect_songs(&response, &mut tracks);
        Ok(tracks)
    }

    /// Asks the site directly: yt-dlp makes one extra request per result, which
    /// turns a search of two seconds into half a minute.
    async fn search_soundcloud(&self, query: &str) -> Result<Vec<RemoteTrack>, String> {
        let remembered = self.soundcloud_key.lock().unwrap().clone();
        let mut fresh = remembered.is_none();
        let mut key = match remembered {
            Some(key) => key,
            None => self.fetch_soundcloud_key().await?,
        };
        loop {
            let response = self
                .client
                .get(SOUNDCLOUD_SEARCH)
                .query(&[("q", query), ("limit", "50"), ("client_id", &key)])
                .send()
                .await
                .map_err(describe)?;
            let refused = matches!(
                response.status(),
                StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN
            );
            if refused && !fresh {
                key = self.fetch_soundcloud_key().await?;
                fresh = true;
                continue;
            }
            let result: Value = response
                .error_for_status()
                .map_err(describe)?
                .json()
                .await
                .map_err(describe)?;
            let found = result["collection"].as_array();
            return Ok(found
                .into_iter()
                .flatten()
                .filter_map(soundcloud_track)
                .collect());
        }
    }

    async fn fetch_soundcloud_key(&self) -> Result<String, String> {
        let page = self
            .client
            .get(SOUNDCLOUD)
            .send()
            .await
            .and_then(|r| r.error_for_status())
            .map_err(describe)?
            .text()
            .await
            .map_err(describe)?;
        let key = soundcloud_key(&page).ok_or("O SoundCloud mudou e a busca parou de funcionar")?;
        *self.soundcloud_key.lock().unwrap() = Some(key.clone());
        Ok(key)
    }
}

async fn search_youtube(ytdlp: &YtDlp, query: &str) -> Result<Vec<RemoteTrack>, String> {
    // The prefix also keeps the query from being read as an option.
    let target = format!("ytsearch30:{query}");
    let output = ytdlp
        .run(&["--flat-playlist", "-J", "--", &target], SEARCH_TIMEOUT)
        .await?;
    let result: Value = serde_json::from_slice(&output).map_err(|e| e.to_string())?;
    let entries = result["entries"].as_array();
    Ok(entries
        .into_iter()
        .flatten()
        .filter_map(youtube_track)
        .collect())
}

fn text(value: &Value) -> Option<String> {
    value.as_str().map(str::to_owned)
}

fn youtube_track(entry: &Value) -> Option<RemoteTrack> {
    let id = entry["id"].as_str()?;
    Some(RemoteTrack {
        id: format!("youtube:{id}"),
        source: Provider::Youtube,
        title: text(&entry["title"])?,
        artist: text(&entry["channel"])
            .or_else(|| text(&entry["uploader"]))
            .unwrap_or_default(),
        album: None,
        genre: None,
        // Live broadcasts have no duration and no plain audio file.
        duration: entry["duration"].as_f64()?,
        artwork: Some(format!("https://i.ytimg.com/vi/{id}/mqdefault.jpg")),
        permalink: None,
    })
}

/// The key is part of the data embedded in the page.
fn soundcloud_key(page: &str) -> Option<String> {
    let (_, rest) = page.split_once(r#""hydratable":"apiClient","data":{"id":""#)?;
    let (key, _) = rest.split_once('"')?;
    Some(key.to_owned())
}

fn soundcloud_track(entry: &Value) -> Option<RemoteTrack> {
    // SNIP is a preview of a paid track; BLOCK is unavailable in this country.
    if entry["policy"] == "SNIP" || entry["policy"] == "BLOCK" {
        return None;
    }
    let artwork = text(&entry["artwork_url"]).or_else(|| text(&entry["user"]["avatar_url"]));
    Some(RemoteTrack {
        id: format!("soundcloud:{}", entry["id"].as_u64()?),
        source: Provider::Soundcloud,
        title: text(&entry["title"])?,
        artist: text(&entry["user"]["username"]).unwrap_or_default(),
        album: None,
        genre: text(&entry["genre"]),
        duration: entry["duration"].as_f64()? / 1000.0,
        artwork: artwork.map(|url| url.replace("-large.", "-t500x500.")),
        permalink: text(&entry["permalink_url"]),
    })
}

/// Song rows sit deep in a layout that changes often, so they are searched for
/// by name instead of by path.
fn collect_songs(node: &Value, tracks: &mut Vec<RemoteTrack>) {
    match node {
        Value::Object(map) => {
            if let Some(row) = map.get("musicResponsiveListItemRenderer") {
                tracks.extend(music_track(row));
            } else {
                map.values().for_each(|v| collect_songs(v, tracks));
            }
        }
        Value::Array(items) => items.iter().for_each(|v| collect_songs(v, tracks)),
        _ => {}
    }
}

fn music_track(row: &Value) -> Option<RemoteTrack> {
    let id = row["playlistItemData"]["videoId"].as_str()?;
    let column = |index: usize| {
        row["flexColumns"][index]["musicResponsiveListItemFlexColumnRenderer"]["text"]["runs"]
            .as_array()
    };
    let title = text(&column(0)?.first()?["text"])?;

    // The second column reads "artist & artist • album • 4:57".
    let mut parts = vec![String::new()];
    let mut album = None;
    for run in column(1)? {
        let content = run["text"].as_str()?;
        if content.trim() == "•" {
            parts.push(String::new());
            continue;
        }
        parts.last_mut()?.push_str(content);
        let page = &run["navigationEndpoint"]["browseEndpoint"]["browseEndpointContextSupportedConfigs"]
            ["browseEndpointContextMusicConfig"]["pageType"];
        if page == "MUSIC_PAGE_TYPE_ALBUM" {
            album = Some(content.to_owned());
        }
    }

    let artwork = row["thumbnail"]["musicThumbnailRenderer"]["thumbnail"]["thumbnails"]
        .as_array()
        .and_then(|all| all.last()?["url"].as_str())
        // The suffix after "=" selects the size.
        .map(|url| match url.rsplit_once("=w") {
            Some((base, _)) => format!("{base}=w544-h544-l90-rj"),
            None => url.to_owned(),
        });
    Some(RemoteTrack {
        id: format!("ytmusic:{id}"),
        source: Provider::Ytmusic,
        title,
        artist: parts.first()?.clone(),
        album,
        genre: None,
        duration: parts.iter().rev().find_map(|p| clock(p)).unwrap_or(0.0),
        artwork,
        permalink: None,
    })
}

/// Parses "4:57" or "1:02:03" into seconds.
fn clock(value: &str) -> Option<f64> {
    if !value.contains(':') {
        return None;
    }
    value
        .split(':')
        .try_fold(0_u32, |total, part| {
            total.checked_mul(60)?.checked_add(part.parse().ok()?)
        })
        .map(f64::from)
}

/// Page and format to request from yt-dlp. The id comes from the webview, so
/// only the characters each site uses are let through.
fn locate(id: &str) -> Option<(String, &'static str)> {
    let (source, key) = id.split_once(':')?;
    let video = |c: char| c.is_ascii_alphanumeric() || c == '-' || c == '_';
    match source {
        "youtube" | "ytmusic" if key.len() == 11 && key.chars().all(video) => Some((
            format!("https://www.youtube.com/watch?v={key}"),
            YOUTUBE_FORMAT,
        )),
        "soundcloud" if !key.is_empty() && key.chars().all(|c| c.is_ascii_digit()) => Some((
            format!("https://api.soundcloud.com/tracks/{key}"),
            SOUNDCLOUD_FORMAT,
        )),
        _ => None,
    }
}

/// Page and format to download a track.
pub fn locate_download(id: &str) -> Option<(String, &'static str)> {
    let (page, format) = locate(id)?;
    let format = if format == YOUTUBE_FORMAT {
        YOUTUBE_WHOLE
    } else {
        format
    };
    Some((page, format))
}

pub fn join_tags(tags: &Value) -> String {
    let tags = tags.as_array().into_iter().flatten();
    tags.filter_map(Value::as_str)
        .collect::<Vec<_>>()
        .join(", ")
}

/// Signed links carry their expiry: `expire` on YouTube, `expires` on SoundCloud.
/// The HLS ones of YouTube have it in the path, as in `/expire/123/`.
/// Zero, which is never reused, when there is none.
fn expiry(url: &str) -> u64 {
    let Ok(url) = reqwest::Url::parse(url) else {
        return 0;
    };
    let in_query = url
        .query_pairs()
        .find(|(k, _)| k == "expire" || k == "expires")
        .and_then(|(_, v)| v.parse().ok());
    let in_path = || {
        let mut parts = url.path_segments()?;
        parts.find(|part| *part == "expire")?;
        parts.next()?.parse().ok()
    };
    in_query.or_else(in_path).unwrap_or(0)
}

#[tauri::command]
pub async fn search_provider(
    ytdlp: State<'_, YtDlp>,
    providers: State<'_, Providers>,
    provider: Provider,
    query: String,
) -> Result<Vec<RemoteTrack>, String> {
    providers.superseded.notify_waiters();
    let superseded = providers.superseded.notified();
    let search = async {
        match provider {
            Provider::Ytmusic => providers.search_music(&query).await,
            Provider::Youtube => search_youtube(&ytdlp, &query).await,
            Provider::Soundcloud => providers.search_soundcloud(&query).await,
        }
    };
    tokio::select! {
        result = search => result,
        () = superseded => Err("Busca substituída".into()),
    }
}

/// Finds the audio address of a track. `fresh` ignores the remembered one.
///
/// Answers through a channel because Android, with the screen off, holds back
/// the results of commands until the app is visible again.
#[tauri::command]
pub fn resolve_stream(
    app: AppHandle,
    id: String,
    fresh: bool,
    done: Channel<Result<Stream, String>>,
) {
    tauri::async_runtime::spawn(async move {
        let result = resolve(&app.state(), &app.state(), id, fresh).await;
        let _ = done.send(result);
    });
}

async fn resolve(
    ytdlp: &YtDlp,
    providers: &Providers,
    id: String,
    fresh: bool,
) -> Result<Stream, String> {
    let (page, format) = locate(&id).ok_or("Identificador de faixa inválido")?;
    let slot = providers
        .streams
        .lock()
        .unwrap()
        .entry(id)
        .or_default()
        .clone();
    let mut slot = slot.lock().await;
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs());
    if let Some(stream) = slot.as_ref()
        && !fresh
        && stream.expires > now + EXPIRY_MARGIN
    {
        return Ok(stream.clone());
    }

    let args = ["--no-playlist", "-j", "-f", format, "--", &page];
    let output = ytdlp.run(&args, RESOLVE_TIMEOUT).await?;
    let info: Value = serde_json::from_slice(&output).map_err(|e| e.to_string())?;
    let url = text(&info["url"]).ok_or("O yt-dlp não encontrou o áudio")?;
    let stream = Stream {
        hls: info["protocol"]
            .as_str()
            .is_some_and(|p| p.starts_with("m3u8")),
        tags: join_tags(&info["tags"]),
        expires: expiry(&url),
        url,
    };
    *slot = Some(stream.clone());
    Ok(stream)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_well_formed_ids_reach_ytdlp() {
        assert!(locate("youtube:P-lxOj0XpEE").is_some());
        assert!(locate("ytmusic:UpvruBhcH38").is_some());
        assert!(locate("soundcloud:1959529755").is_some());
        for bad in [
            "youtube:",
            "youtube:P-lxOj0XpE&",
            "youtube:P-lxOj0XpEE&list=x",
            "soundcloud:../x",
            "soundcloud:",
            "audius:4zXvd",
            "P-lxOj0XpEE",
        ] {
            assert!(locate(bad).is_none(), "{bad}");
        }
    }

    #[test]
    fn reads_songs_from_a_music_response() {
        let run = |text: &str, page: &str| {
            json!({ "text": text, "navigationEndpoint": { "browseEndpoint": {
                "browseEndpointContextSupportedConfigs": {
                    "browseEndpointContextMusicConfig": { "pageType": page }
            }}}})
        };
        let column = |runs: Value| json!({ "musicResponsiveListItemFlexColumnRenderer": { "text": { "runs": runs } } });
        let response = json!({ "contents": [{ "shelf": [
            { "musicResponsiveListItemRenderer": {
                "playlistItemData": { "videoId": "UpvruBhcH38" },
                "flexColumns": [
                    column(json!([{ "text": "Oceano" }])),
                    column(json!([
                        run("Djavan", "MUSIC_PAGE_TYPE_ARTIST"),
                        { "text": " e " },
                        run("Outro", "MUSIC_PAGE_TYPE_ARTIST"),
                        { "text": " • " },
                        run("Djavan 1989", "MUSIC_PAGE_TYPE_ALBUM"),
                        { "text": " • " },
                        { "text": "4:57" },
                    ])),
                ],
                "thumbnail": { "musicThumbnailRenderer": { "thumbnail": { "thumbnails": [
                    { "url": "https://yt3.example/abc=w120-h120-l90-rj" }
                ]}}},
            }},
            { "musicResponsiveListItemRenderer": { "flexColumns": [] } },
        ]}]});
        let mut tracks = Vec::new();
        collect_songs(&response, &mut tracks);
        assert_eq!(
            tracks,
            [RemoteTrack {
                id: "ytmusic:UpvruBhcH38".into(),
                source: Provider::Ytmusic,
                title: "Oceano".into(),
                artist: "Djavan e Outro".into(),
                album: Some("Djavan 1989".into()),
                genre: None,
                duration: 297.0,
                artwork: Some("https://yt3.example/abc=w544-h544-l90-rj".into()),
                permalink: None,
            }]
        );
    }

    #[test]
    fn skips_live_broadcasts() {
        let mut entry = json!({ "id": "x", "title": "t", "channel": "c", "duration": 10 });
        assert!(youtube_track(&entry).is_some());
        entry["duration"] = Value::Null;
        assert!(youtube_track(&entry).is_none());
    }

    #[test]
    fn reads_soundcloud_and_hides_previews() {
        let page = r#"[{"hydratable":"apiClient","data":{"id":"abc123","isExpiring":true}}]"#;
        assert_eq!(soundcloud_key(page), Some("abc123".into()));
        assert_eq!(soundcloud_key("<html>"), None);

        let mut entry = json!({
            "id": 7, "title": "t", "genre": "Trap", "duration": 1500, "policy": "ALLOW",
            "user": { "username": "u" }, "artwork_url": "https://a.example/x-large.jpg",
        });
        let track = soundcloud_track(&entry).unwrap();
        assert_eq!((track.id.as_str(), track.duration), ("soundcloud:7", 1.5));
        assert_eq!(track.genre.as_deref(), Some("Trap"));
        assert_eq!(track.artwork.unwrap(), "https://a.example/x-t500x500.jpg");
        entry["policy"] = "SNIP".into();
        assert!(soundcloud_track(&entry).is_none());
    }

    #[test]
    fn joins_tags() {
        assert_eq!(join_tags(&json!(["funk", "mc"])), "funk, mc");
        assert_eq!(join_tags(&Value::Null), "");
    }

    #[test]
    fn reads_clock_and_expiry() {
        assert_eq!(clock("1:02:03"), Some(3723.0));
        assert_eq!(clock("AC:DC"), None);
        assert_eq!(clock("1989"), None);
        assert_eq!(expiry("https://a.example/v?expire=12&x=1"), 12);
        assert_eq!(expiry("https://a.example/v.m3u8?expires=34"), 34);
        assert_eq!(expiry("https://a.example/expire/56/ei/x/index.m3u8"), 56);
        assert_eq!(expiry("https://a.example/v"), 0);
    }

    /// Talks to the real sites: `cargo test --lib -- --ignored`, with yt-dlp in
    /// the PATH.
    #[test]
    #[ignore = "needs network and yt-dlp"]
    fn live_search() {
        let ytdlp = YtDlp::new(&std::env::temp_dir().join("parrot-none"));
        let providers = Providers::new().unwrap();
        tauri::async_runtime::block_on(async {
            let query = "djavan oceano";
            let (youtube, music, soundcloud) = tokio::join!(
                search_youtube(&ytdlp, query),
                providers.search_music(query),
                providers.search_soundcloud(query),
            );
            for found in [youtube, music, soundcloud] {
                let found = found.unwrap();
                assert!(found.len() >= 5);
                assert!(found.iter().all(|t| locate(&t.id).is_some()));
                println!("{} {:?}", found.len(), found[0]);
            }
        });
    }
}
