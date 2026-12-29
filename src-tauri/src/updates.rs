//! Finds and downloads new versions of the app while it is in use. What a
//! version looks like and how it is installed depends on the system.

use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
    time::Duration,
};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::{
    settings::Settings,
    storage::{read_json, write_json},
    ytdlp::now,
};

#[cfg(target_os = "android")]
mod android;
#[cfg(any(target_os = "android", test))]
#[cfg_attr(desktop, allow(dead_code))]
mod apk;
#[cfg(desktop)]
mod desktop;
#[cfg(windows)]
mod msi;

#[cfg(target_os = "android")]
use android as system;
#[cfg(target_os = "android")]
pub use android::{init, set_downloading};
#[cfg(desktop)]
use desktop as system;
#[cfg(windows)]
pub use msi::finish;

/// Leaves the network alone while the app opens.
const START_DELAY: Duration = Duration::from_secs(30);

/// How often to see whether a check is due.
const TICK: Duration = Duration::from_secs(600);

/// Seconds between two checks, and between two attempts that failed.
const INTERVAL: u64 = 24 * 3600;
const RETRY: u64 = 3600;

/// Written in the folder of the packages when an installation fails after the
/// app was closed for it.
const FAILURE: &str = "failure.txt";

/// Where the files of the releases are, whatever the version.
#[cfg(target_os = "android")]
const LATEST: &str = "https://github.com/WeslenPy/ParrotPlayer/releases/latest/download";

#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase", tag = "kind")]
enum Phase {
    #[default]
    Idle,
    Checking,
    Downloading {
        version: String,
    },
    /// On disk, waiting to be installed.
    Ready {
        version: String,
    },
}

/// What the interface shows.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    current: String,
    automatic: bool,
    phase: Phase,
}

pub struct Updates {
    store: Store,
    phase: Mutex<Phase>,
    /// Held by whoever is looking for a version or installing one.
    busy: tokio::sync::Mutex<()>,
}

/// The package that waits to be installed, and what the release says about it.
struct Store {
    dir: PathBuf,
}

/// Written after the package, so that it never points to an unfinished one.
#[derive(Default, Serialize, Deserialize)]
struct Entry {
    file: String,
    release: serde_json::Value,
}

impl Store {
    fn index(&self) -> PathBuf {
        self.dir.join("release.json")
    }

    /// Where to download a version to, before `keep`.
    fn partial(&self, version: &str) -> Result<PathBuf, String> {
        fs::create_dir_all(&self.dir).map_err(|e| e.to_string())?;
        Ok(self.dir.join(format!("{version}.part")))
    }

    /// Replaces the previous package by the one in `partial`.
    fn keep(&self, version: &str, release: serde_json::Value) -> Result<(), String> {
        let file = format!("{version}.package");
        fs::rename(self.partial(version)?, self.dir.join(&file)).map_err(|e| e.to_string())?;
        write_json(
            &self.index(),
            &Entry {
                file: file.clone(),
                release,
            },
        )?;
        self.clear_except(&file);
        Ok(())
    }

    fn package(&self) -> Option<(PathBuf, serde_json::Value)> {
        let entry: Entry = read_json(&self.index());
        // The name comes from a file, and must not lead out of the folder.
        let name = Path::new(&entry.file).file_name()?;
        let path = self.dir.join(name);
        path.is_file().then_some((path, entry.release))
    }

    fn clear_except(&self, keep: &str) {
        for entry in fs::read_dir(&self.dir).into_iter().flatten().flatten() {
            if entry.file_name() != keep && entry.path() != self.index() {
                let _ = fs::remove_file(entry.path());
            }
        }
    }

    fn clear(&self) {
        let _ = fs::remove_dir_all(&self.dir);
    }
}

/// Whether to look for a version at `now`. A date in the future means that the
/// clock was wrong.
fn due(now: u64, succeeded: Option<u64>, attempted: Option<u64>) -> bool {
    let passed = |since: Option<u64>, wait| {
        since.is_none_or(|t| now.checked_sub(t).is_none_or(|elapsed| elapsed >= wait))
    };
    passed(succeeded, INTERVAL) && passed(attempted, RETRY)
}

impl Updates {
    pub fn new(data_dir: &Path) -> Self {
        Self {
            store: Store {
                dir: data_dir.join("updates"),
            },
            phase: Mutex::default(),
            busy: tokio::sync::Mutex::default(),
        }
    }

    fn phase(&self) -> Phase {
        self.phase.lock().unwrap().clone()
    }

    fn snapshot(&self, app: &AppHandle) -> Snapshot {
        Snapshot {
            current: app.package_info().version.to_string(),
            automatic: app.state::<Settings>().app_updates(),
            phase: self.phase(),
        }
    }

    fn enter(&self, app: &AppHandle, phase: Phase) {
        *self.phase.lock().unwrap() = phase;
        let _ = app.emit("app-update", self.snapshot(app));
    }

    /// Runs for as long as the app is open.
    pub async fn keep_updated(&self, app: &AppHandle) {
        self.recover(app).await;
        // A development build is always older than the last release.
        if cfg!(debug_assertions) {
            return;
        }
        tokio::time::sleep(START_DELAY).await;
        let settings = app.state::<Settings>();
        let (mut succeeded, mut attempted) = (None, None);
        loop {
            if settings.app_updates() && due(now(), succeeded, attempted) {
                attempted = Some(now());
                match self.look(app, false).await {
                    Ok(()) => succeeded = Some(now()),
                    Err(error) => eprintln!("app update failed: {error}"),
                }
            }
            // Short waits against the clock, because a long one would not
            // count the time that the computer spends asleep.
            let _ = tokio::time::timeout(TICK, settings.app_updates_changed.notified()).await;
        }
    }

    /// Offers again what a previous session downloaded, and deletes what is
    /// already installed.
    async fn recover(&self, app: &AppHandle) {
        let _busy = self.busy.lock().await;
        match system::stored(app, &self.store).await {
            Some(version) => {
                self.enter(app, Phase::Ready { version });
                system::offer(app, &self.store).await;
            }
            None => self.store.clear(),
        }
    }

    /// Looks for a newer version and downloads it. `asked` by the user, who
    /// then does not mind using mobile data.
    async fn look(&self, app: &AppHandle, asked: bool) -> Result<(), String> {
        let _busy = self.busy.lock().await;
        let before = self.phase();
        // One that is ready can be installed until a newer one takes its place.
        let ready = match &before {
            Phase::Ready { version } => Some(version.clone()),
            _ => None,
        };
        let show = |phase| {
            if ready.is_none() {
                self.enter(app, phase);
            }
        };
        let search = async {
            show(Phase::Checking);
            let Some(found) = system::find(app, asked).await? else {
                return Ok(None);
            };
            let version = found.version.clone();
            if ready.as_ref() == Some(&version) {
                return Ok(None);
            }
            show(Phase::Downloading {
                version: version.clone(),
            });
            system::fetch(app, &self.store, found, asked).await?;
            Ok(Some(version))
        };
        let result: Result<_, String> = search.await;
        match result {
            Ok(Some(version)) => {
                self.enter(app, Phase::Ready { version });
                system::offer(app, &self.store).await;
                Ok(())
            }
            Ok(None) => {
                show(Phase::Idle);
                Ok(())
            }
            Err(error) => {
                show(Phase::Idle);
                Err(error)
            }
        }
    }
}

#[tauri::command]
pub fn get_app_update(app: AppHandle, updates: State<'_, Updates>) -> Snapshot {
    updates.snapshot(&app)
}

#[tauri::command]
pub async fn check_app_update(
    app: AppHandle,
    updates: State<'_, Updates>,
) -> Result<Snapshot, String> {
    updates.look(&app, true).await?;
    Ok(updates.snapshot(&app))
}

/// On success the app usually ends before this returns.
#[tauri::command]
pub async fn install_app_update(app: AppHandle, updates: State<'_, Updates>) -> Result<(), String> {
    let _busy = updates
        .busy
        .try_lock()
        .map_err(|_| "Uma versão mais nova está sendo baixada. Tente de novo em instantes.")?;
    system::install(&app, &updates.store).await
}

#[tauri::command]
pub async fn set_app_updates(
    app: AppHandle,
    updates: State<'_, Updates>,
    automatic: bool,
) -> Result<Snapshot, String> {
    app.state::<Settings>().set_app_updates(automatic)?;
    system::offer(&app, &updates.store).await;
    Ok(updates.snapshot(&app))
}

/// Why the last installation failed, told only once.
#[tauri::command]
pub fn take_update_failure(updates: State<'_, Updates>) -> Option<String> {
    let path = updates.store.dir.join(FAILURE);
    let failure = fs::read_to_string(&path).ok()?;
    let _ = fs::remove_file(path);
    Some(failure)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn looks_once_a_day_and_insists_after_an_hour() {
        let start = 1_800_000_000;
        assert!(due(start, None, None));
        let done = Some(start);
        assert!(!due(start + INTERVAL - 1, done, done));
        assert!(due(start + INTERVAL, done, done));
        assert!(!due(start + RETRY - 1, None, done), "failed just now");
        assert!(due(start + RETRY, None, done));
        assert!(due(start - 10, done, done), "clock moved back");
    }

    #[test]
    fn keeps_only_the_newest_package() {
        let dir = std::env::temp_dir().join(format!("parrot-updates-{}", std::process::id()));
        let store = Store { dir: dir.clone() };
        assert!(store.package().is_none());

        for version in ["1.0.0", "1.1.0"] {
            fs::write(store.partial(version).unwrap(), version).unwrap();
            store.keep(version, version.into()).unwrap();
        }
        // An unfinished one does not hide the one that is ready.
        fs::write(store.partial("1.2.0").unwrap(), "half").unwrap();
        let (path, release) = store.package().unwrap();
        assert_eq!(fs::read_to_string(path).unwrap(), "1.1.0");
        assert_eq!(release, "1.1.0");
        assert!(!dir.join("1.0.0.package").exists());

        store.clear();
        assert!(!dir.exists());
    }
}
