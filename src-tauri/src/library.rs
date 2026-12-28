//! Local music library: folder scanning and tag reading.

use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
    time::UNIX_EPOCH,
};

use lofty::{
    file::{AudioFile, TaggedFileExt},
    picture::{MimeType, PictureType},
    tag::Accessor,
};
use serde::{Deserialize, Serialize};

use crate::storage::stable_hash;

/// Formats that the system webview can decode.
const EXTENSIONS: &[&str] = &[
    "mp3", "flac", "ogg", "oga", "opus", "wav", "m4a", "aac", "webm",
];

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct LocalTrack {
    pub id: String,
    pub source: String,
    pub title: String,
    pub artist: String,
    pub album: Option<String>,
    /// Empty when the file has none; `None` in libraries saved before it was read.
    pub genre: Option<String>,
    pub track_number: u32,
    pub disc_number: u32,
    pub duration: f64,
    pub path: String,
    pub cover_path: Option<String>,
    modified: u64,
    size: u64,
}

fn is_audio(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| EXTENSIONS.contains(&e.to_ascii_lowercase().as_str()))
}

/// Lists the audio files inside the folders.
#[cfg(any(desktop, test))]
pub fn find(folders: &[PathBuf]) -> Vec<PathBuf> {
    folders
        .iter()
        .flat_map(|folder| walkdir::WalkDir::new(folder))
        .filter_map(Result::ok)
        .filter(|entry| entry.file_type().is_file())
        .map(walkdir::DirEntry::into_path)
        .collect()
}

/// Reads every file, reusing entries of `known` whose file did not change.
pub fn scan(files: Vec<PathBuf>, known: Vec<LocalTrack>, covers: &Path) -> Vec<LocalTrack> {
    let mut known: HashMap<String, LocalTrack> =
        known.into_iter().map(|t| (t.path.clone(), t)).collect();
    // Keyed by path, so overlapping folders do not produce duplicates.
    let mut found: HashMap<String, LocalTrack> = HashMap::new();

    for file in files.iter().filter(|f| is_audio(f)) {
        let path = file.to_string_lossy().into_owned();
        if found.contains_key(&path) {
            continue;
        }
        let Ok(meta) = fs::metadata(file) else {
            continue;
        };
        let modified = meta
            .modified()
            .ok()
            .and_then(|m| m.duration_since(UNIX_EPOCH).ok())
            .map_or(0, |d| d.as_secs());
        let track = match known.remove(&path) {
            Some(t)
                if t.modified == modified
                    && t.size == meta.len()
                    && t.genre.is_some()
                    && t.cover_path.as_ref().is_none_or(|c| Path::new(c).exists()) =>
            {
                t
            }
            _ => read_track(file, modified, meta.len(), covers),
        };
        found.insert(path, track);
    }

    let mut tracks: Vec<_> = found.into_values().collect();
    tracks.sort_by_cached_key(|t| {
        (
            t.artist.to_lowercase(),
            t.album.as_deref().unwrap_or_default().to_lowercase(),
            t.disc_number,
            t.track_number,
            t.title.to_lowercase(),
            t.path.clone(),
        )
    });
    tracks
}

/// Reads tags. Unreadable tags still yield a track named after the file.
fn read_track(path: &Path, modified: u64, size: u64, covers: &Path) -> LocalTrack {
    let full_path = path.to_string_lossy().into_owned();
    let mut track = LocalTrack {
        id: format!("local:{}", stable_hash(full_path.as_bytes())),
        source: "local".into(),
        title: path
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_default(),
        artist: "Artista desconhecido".into(),
        genre: Some(String::new()),
        path: full_path,
        modified,
        size,
        ..Default::default()
    };
    let Ok(file) = lofty::read_from_path(path) else {
        return track;
    };
    track.duration = file.properties().duration().as_secs_f64();

    if let Some(tag) = file.primary_tag().or_else(|| file.first_tag()) {
        let text = |value: Option<std::borrow::Cow<'_, str>>| {
            value
                .map(|v| v.trim().to_string())
                .filter(|v| !v.is_empty())
        };
        if let Some(title) = text(tag.title()) {
            track.title = title;
        }
        if let Some(artist) = text(tag.artist()) {
            track.artist = artist;
        }
        track.album = text(tag.album());
        track.genre = Some(text(tag.genre()).unwrap_or_default());
        track.track_number = tag.track().unwrap_or(0);
        track.disc_number = tag.disk().unwrap_or(0);

        let pictures = tag.pictures();
        track.cover_path = pictures
            .iter()
            .find(|p| p.pic_type() == PictureType::CoverFront)
            .or_else(|| pictures.first())
            .and_then(|p| save_cover(p.data(), p.mime_type(), covers));
    }
    track
}

/// Stores a cover named by its content, so an album shares a single file.
fn save_cover(data: &[u8], mime: Option<&MimeType>, covers: &Path) -> Option<String> {
    let extension = match mime {
        Some(MimeType::Png) => "png",
        Some(MimeType::Gif) => "gif",
        Some(MimeType::Bmp) => "bmp",
        _ => "jpg",
    };
    let target = covers.join(format!("{}.{extension}", stable_hash(data)));
    if !target.exists() {
        fs::write(&target, data).ok()?;
    }
    Some(target.to_string_lossy().into_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// One second of 8 kHz, 8-bit mono silence.
    fn wav() -> Vec<u8> {
        let samples = 8000_u32;
        let mut out = Vec::new();
        out.extend(b"RIFF");
        out.extend((36 + samples).to_le_bytes());
        out.extend(b"WAVEfmt ");
        out.extend(16_u32.to_le_bytes());
        out.extend(1_u16.to_le_bytes());
        out.extend(1_u16.to_le_bytes());
        out.extend(8000_u32.to_le_bytes());
        out.extend(8000_u32.to_le_bytes());
        out.extend(1_u16.to_le_bytes());
        out.extend(8_u16.to_le_bytes());
        out.extend(b"data");
        out.extend(samples.to_le_bytes());
        out.extend(vec![128_u8; samples as usize]);
        out
    }

    #[test]
    fn scans_nested_audio_once_and_survives_bad_files() {
        let root = std::env::temp_dir().join(format!("parrot-library-{}", std::process::id()));
        let nested = root.join("álbum");
        fs::create_dir_all(&nested).unwrap();
        fs::write(nested.join("Canção.WAV"), wav()).unwrap();
        fs::write(root.join("broken.mp3"), "not audio").unwrap();
        fs::write(root.join("notes.txt"), "ignore me").unwrap();

        let tracks = scan(find(&[root.clone(), nested]), Vec::new(), &root);
        assert_eq!(tracks.len(), 2);
        let song = tracks.iter().find(|t| t.title == "Canção").unwrap();
        assert!((song.duration - 1.0).abs() < 0.05);
        assert!(tracks.iter().any(|t| t.title == "broken"));

        // Unchanged files come from the cache.
        let mut cached = tracks.clone();
        cached.iter_mut().for_each(|t| t.title = "cached".into());
        let again = scan(find(std::slice::from_ref(&root)), cached, &root);
        assert!(again.iter().all(|t| t.title == "cached"));

        // Except those saved before the genre was read.
        let mut old = again;
        old.iter_mut().for_each(|t| t.genre = None);
        let again = scan(find(std::slice::from_ref(&root)), old, &root);
        assert!(again.iter().all(|t| t.title != "cached" && t.genre.is_some()));

        fs::remove_dir_all(root).unwrap();
    }
}
