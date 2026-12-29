//! Choices of the user that the backend depends on. Those that only matter to
//! the interface are kept by the interface itself.

#[cfg(desktop)]
use std::fs;
use std::{
    path::{Path, PathBuf},
    sync::Mutex,
};

use serde::{Deserialize, Serialize};
#[cfg(desktop)]
use tauri::AppHandle;
use tauri::State;
#[cfg(desktop)]
use tauri_plugin_dialog::DialogExt;
#[cfg(desktop)]
use tauri_plugin_opener::OpenerExt;
use tokio::sync::Notify;

use crate::{
    downloads::Downloads,
    storage::{read_json, write_json},
};

/// How often yt-dlp looks for a new version.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum UpdateInterval {
    Never,
    SixHours,
    #[default]
    Daily,
    Weekly,
}

impl UpdateInterval {
    fn seconds(self) -> Option<u64> {
        const HOUR: u64 = 3600;
        match self {
            Self::Never => None,
            Self::SixHours => Some(6 * HOUR),
            Self::Daily => Some(24 * HOUR),
            Self::Weekly => Some(7 * 24 * HOUR),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct Values {
    /// `None` keeps downloads in the app data directory.
    download_dir: Option<PathBuf>,
    ytdlp_updates: UpdateInterval,
    /// Last successful check, in seconds since 1970, so that the interval
    /// also counts the time during which the app was closed.
    ytdlp_checked_at: u64,
    /// Whether new versions of the app are downloaded by themselves.
    app_updates: bool,
}

impl Default for Values {
    fn default() -> Self {
        Self {
            download_dir: None,
            ytdlp_updates: UpdateInterval::default(),
            ytdlp_checked_at: 0,
            app_updates: true,
        }
    }
}

pub struct Settings {
    path: PathBuf,
    values: Mutex<Values>,
    /// Wakes the updater when the interval changes.
    pub interval_changed: Notify,
    /// Wakes the updater of the app when the user turns it on.
    pub app_updates_changed: Notify,
}

/// What the interface shows.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    download_dir: String,
    custom_download_dir: bool,
    ytdlp_updates: UpdateInterval,
}

impl Settings {
    pub fn open(data_dir: &Path) -> Self {
        let path = data_dir.join("settings.json");
        Self {
            values: Mutex::new(read_json(&path)),
            interval_changed: Notify::new(),
            app_updates_changed: Notify::new(),
            path,
        }
    }

    pub fn download_dir(&self) -> Option<PathBuf> {
        self.values.lock().unwrap().download_dir.clone()
    }

    /// Whether yt-dlp should look for a new version at `now`.
    pub fn ytdlp_check_due(&self, now: u64) -> bool {
        let values = self.values.lock().unwrap();
        values.ytdlp_updates.seconds().is_some_and(|interval| {
            // A date in the future means that the clock was wrong.
            now.checked_sub(values.ytdlp_checked_at)
                .is_none_or(|elapsed| elapsed >= interval)
        })
    }

    pub fn ytdlp_checked(&self, now: u64) -> Result<(), String> {
        self.change(|v| v.ytdlp_checked_at = now)
    }

    pub fn app_updates(&self) -> bool {
        self.values.lock().unwrap().app_updates
    }

    pub fn set_app_updates(&self, on: bool) -> Result<(), String> {
        self.change(|v| v.app_updates = on)?;
        self.app_updates_changed.notify_one();
        Ok(())
    }

    /// Changes the values only if they could be saved.
    fn change(&self, apply: impl FnOnce(&mut Values)) -> Result<(), String> {
        let mut values = self.values.lock().unwrap();
        let mut changed = values.clone();
        apply(&mut changed);
        write_json(&self.path, &changed)?;
        *values = changed;
        Ok(())
    }

    fn snapshot(&self, downloads: &Downloads) -> Snapshot {
        Snapshot {
            download_dir: downloads.dir().to_string_lossy().into_owned(),
            custom_download_dir: self.download_dir().is_some(),
            ytdlp_updates: self.values.lock().unwrap().ytdlp_updates,
        }
    }
}

/// Fails now rather than on the next download.
#[cfg(desktop)]
fn check_writable(dir: &Path) -> Result<(), String> {
    let probe = dir.join(format!(".parrotplayer-{}.tmp", std::process::id()));
    fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&probe)
        .map_err(|e| format!("Não é possível gravar nesta pasta: {e}"))?;
    let _ = fs::remove_file(probe);
    Ok(())
}

#[tauri::command]
pub fn get_settings(settings: State<'_, Settings>, downloads: State<'_, Downloads>) -> Snapshot {
    settings.snapshot(&downloads)
}

/// Opens the folder picker. Returns `None` when the user cancels.
#[cfg(desktop)]
#[tauri::command]
pub async fn pick_download_dir(
    app: AppHandle,
    settings: State<'_, Settings>,
    downloads: State<'_, Downloads>,
) -> Result<Option<Snapshot>, String> {
    let dialog = app
        .dialog()
        .file()
        .set_title("Escolha a pasta de downloads")
        .set_directory(downloads.dir());
    let picked = tauri::async_runtime::spawn_blocking(move || dialog.blocking_pick_folder())
        .await
        .map_err(|e| e.to_string())?;
    let Some(folder) = picked else {
        return Ok(None);
    };
    let folder = folder.into_path().map_err(|e| e.to_string())?;
    check_writable(&folder)?;
    settings.change(|v| v.download_dir = Some(folder.clone()))?;
    downloads.set_dir(Some(folder));
    Ok(Some(settings.snapshot(&downloads)))
}

#[cfg(desktop)]
#[tauri::command]
pub fn reset_download_dir(
    settings: State<'_, Settings>,
    downloads: State<'_, Downloads>,
) -> Result<Snapshot, String> {
    settings.change(|v| v.download_dir = None)?;
    downloads.set_dir(None);
    Ok(settings.snapshot(&downloads))
}

/// Shows the folder in the file manager.
#[cfg(desktop)]
#[tauri::command]
pub fn open_download_dir(app: AppHandle, downloads: State<'_, Downloads>) -> Result<(), String> {
    app.opener()
        .open_path(downloads.dir().to_string_lossy(), None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_ytdlp_updates(
    settings: State<'_, Settings>,
    downloads: State<'_, Downloads>,
    interval: UpdateInterval,
) -> Result<Snapshot, String> {
    settings.change(|v| v.ytdlp_updates = interval)?;
    settings.interval_changed.notify_one();
    Ok(settings.snapshot(&downloads))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn changes_survive_a_restart() {
        let dir = std::env::temp_dir().join(format!("parrot-settings-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();

        let settings = Settings::open(&dir);
        assert_eq!(settings.download_dir(), None);
        settings
            .change(|v| v.download_dir = Some(dir.clone()))
            .unwrap();
        settings.ytdlp_checked(1_000_000).unwrap();
        assert!(settings.app_updates());
        settings.set_app_updates(false).unwrap();

        let reopened = Settings::open(&dir);
        assert_eq!(reopened.download_dir(), Some(dir.clone()));
        assert!(!reopened.ytdlp_check_due(1_000_001));
        assert!(!reopened.app_updates());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn ytdlp_checks_follow_the_interval() {
        const DAY: u64 = 24 * 3600;
        let dir = std::env::temp_dir().join(format!("parrot-interval-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let settings = Settings::open(&dir);
        let now = 1_800_000_000;
        assert!(settings.ytdlp_check_due(now), "never checked");

        settings.ytdlp_checked(now).unwrap();
        assert!(!settings.ytdlp_check_due(now + DAY - 1));
        assert!(settings.ytdlp_check_due(now + DAY));
        assert!(settings.ytdlp_check_due(now - 1), "clock moved back");

        let set = |interval| settings.change(|v| v.ytdlp_updates = interval).unwrap();
        set(UpdateInterval::SixHours);
        assert!(settings.ytdlp_check_due(now + DAY / 4));
        set(UpdateInterval::Weekly);
        assert!(!settings.ytdlp_check_due(now + 6 * DAY));
        assert!(settings.ytdlp_check_due(now + 7 * DAY));
        set(UpdateInterval::Never);
        assert!(!settings.ytdlp_check_due(now + 1000 * DAY));
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn missing_fields_take_the_default() {
        assert_eq!(
            serde_json::from_str::<Values>("{}").unwrap(),
            Values::default()
        );
    }

    #[test]
    fn probing_a_folder_leaves_nothing_behind() {
        let dir = std::env::temp_dir().join(format!("parrot-probe-{}", std::process::id()));
        assert!(check_writable(&dir).is_err());
        fs::create_dir_all(&dir).unwrap();
        assert!(check_writable(&dir).is_ok());
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 0);
        fs::remove_dir_all(dir).unwrap();
    }
}
