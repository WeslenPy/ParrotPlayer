mod cache;
mod downloads;
mod library;
mod m4a;
#[cfg(target_os = "android")]
mod player;
mod providers;
mod settings;
mod storage;
mod updates;
mod ytdlp;

#[cfg(desktop)]
use std::path::Path;
use std::{fs, path::PathBuf, sync::Mutex};

use downloads::Downloads;
use library::LocalTrack;
use serde::Serialize;
use tauri::{AppHandle, Manager, State};
#[cfg(desktop)]
use tauri_plugin_dialog::DialogExt;

struct Library {
    data_dir: PathBuf,
    folders: Mutex<Vec<PathBuf>>,
    /// Serializes scans so that concurrent ones cannot overwrite each other.
    tracks: tokio::sync::Mutex<Vec<LocalTrack>>,
    /// Serializes writes of the UI state.
    state: Mutex<()>,
}

impl Library {
    fn covers(&self) -> PathBuf {
        self.data_dir.join("covers")
    }

    fn folder_names(&self) -> Vec<String> {
        let folders = self.folders.lock().unwrap();
        folders
            .iter()
            .map(|f| f.to_string_lossy().into_owned())
            .collect()
    }

    #[cfg(desktop)]
    fn save_folders(&self) -> Result<(), String> {
        let folders = self.folders.lock().unwrap();
        storage::write_json(&self.data_dir.join("folders.json"), &*folders)
    }

    /// Whether there is somewhere to read music from.
    #[cfg(desktop)]
    fn ready(&self, _app: &AppHandle) -> bool {
        !self.folders.lock().unwrap().is_empty()
    }

    #[cfg(target_os = "android")]
    fn ready(&self, app: &AppHandle) -> bool {
        app.state::<player::Player>().has_audio_access()
    }

    async fn rescan(&self, app: &AppHandle) -> Result<LibrarySnapshot, String> {
        let mut tracks = self.tracks.lock().await;
        #[cfg(desktop)]
        let list_files = {
            let folders = self.folders.lock().unwrap().clone();
            move || Ok::<_, String>(library::find(&folders))
        };
        #[cfg(target_os = "android")]
        let list_files = {
            let app = app.clone();
            move || app.state::<player::Player>().audio_files()
        };
        let known = tracks.clone();
        let covers = self.covers();
        *tracks = tauri::async_runtime::spawn_blocking(move || {
            Ok::<_, String>(library::scan(list_files()?, known, &covers))
        })
        .await
        .map_err(|e| e.to_string())??;
        storage::write_json(&self.data_dir.join("library.json"), &*tracks)?;
        Ok(LibrarySnapshot {
            ready: self.ready(app),
            folders: self.folder_names(),
            tracks: tracks.clone(),
        })
    }
}

#[derive(Serialize)]
struct LibrarySnapshot {
    ready: bool,
    folders: Vec<String>,
    tracks: Vec<LocalTrack>,
}

/// Lets the webview read files from a folder.
#[cfg(desktop)]
fn allow_folder(app: &AppHandle, folder: &Path) -> Result<(), String> {
    app.asset_protocol_scope()
        .allow_directory(folder, true)
        .map_err(|e| e.to_string())
}

/// Returns the library as of the last scan, without touching the disk.
#[tauri::command]
async fn get_library(
    app: AppHandle,
    library: State<'_, Library>,
) -> Result<LibrarySnapshot, String> {
    let tracks = library.tracks.lock().await.clone();
    Ok(LibrarySnapshot {
        ready: library.ready(&app),
        folders: library.folder_names(),
        tracks,
    })
}

#[tauri::command]
async fn rescan_library(
    app: AppHandle,
    library: State<'_, Library>,
) -> Result<LibrarySnapshot, String> {
    library.rescan(&app).await
}

/// Opens the folder picker. Returns `None` when the user cancels.
#[cfg(desktop)]
#[tauri::command]
async fn add_folder(
    app: AppHandle,
    library: State<'_, Library>,
) -> Result<Option<LibrarySnapshot>, String> {
    let dialog = app
        .dialog()
        .file()
        .set_title("Escolha uma pasta de músicas");
    let picked = tauri::async_runtime::spawn_blocking(move || dialog.blocking_pick_folder())
        .await
        .map_err(|e| e.to_string())?;
    let Some(folder) = picked else {
        return Ok(None);
    };
    let folder = folder.into_path().map_err(|e| e.to_string())?;
    allow_folder(&app, &folder)?;
    {
        let mut folders = library.folders.lock().unwrap();
        if !folders.contains(&folder) {
            folders.push(folder);
        }
    }
    library.save_folders()?;
    library.rescan(&app).await.map(Some)
}

/// Stops indexing a folder. Files on disk are left alone.
#[cfg(desktop)]
#[tauri::command]
async fn remove_folder(
    app: AppHandle,
    library: State<'_, Library>,
    folder: String,
) -> Result<LibrarySnapshot, String> {
    library
        .folders
        .lock()
        .unwrap()
        .retain(|f| f.to_string_lossy() != folder);
    library.save_folders()?;
    library.rescan(&app).await
}

#[tauri::command]
fn load_state(library: State<'_, Library>) -> serde_json::Value {
    storage::read_json(&library.data_dir.join("state.json"))
}

#[tauri::command]
async fn save_state(library: State<'_, Library>, state: serde_json::Value) -> Result<(), String> {
    let _guard = library.state.lock().unwrap();
    storage::write_json(&library.data_dir.join("state.json"), &state)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(windows)]
    if updates::finish() {
        return;
    }
    let builder = tauri::Builder::default();
    #[cfg(desktop)]
    let builder = builder
        // Must be the first plugin: a second launch focuses the open window.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build());
    #[cfg(target_os = "android")]
    let builder = builder
        .plugin(player::init())
        .plugin(ytdlp::init())
        .plugin(updates::init());

    builder
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            fs::create_dir_all(data_dir.join("covers"))?;

            let folders: Vec<PathBuf> = storage::read_json(&data_dir.join("folders.json"));
            #[cfg(desktop)]
            for folder in &folders {
                allow_folder(app.handle(), folder)?;
            }
            let scope = app.asset_protocol_scope();
            scope.allow_directory(data_dir.join("covers"), false)?;

            let downloads = Downloads::open(&data_dir)?;
            downloads.allow_files(app.handle())?;
            let cache = cache::Cache::open(&data_dir)?;
            cache.allow_files(app.handle())?;
            app.manage(cache);
            let settings = settings::Settings::open(&data_dir);
            #[cfg(desktop)]
            {
                downloads.set_dir(settings.download_dir());
                app.manage(ytdlp::YtDlp::new(&data_dir));
            }
            app.manage(settings);
            app.manage(providers::Providers::new()?);
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                let ytdlp = handle.state::<ytdlp::YtDlp>();
                ytdlp
                    .keep_updated(&handle.state::<settings::Settings>())
                    .await;
            });
            app.manage(updates::Updates::new(&data_dir));
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                handle
                    .state::<updates::Updates>()
                    .keep_updated(&handle)
                    .await;
            });
            app.manage(downloads);
            app.manage(Library {
                folders: Mutex::new(folders),
                tracks: tokio::sync::Mutex::new(storage::read_json(&data_dir.join("library.json"))),
                state: Mutex::default(),
                data_dir,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_library,
            rescan_library,
            #[cfg(desktop)]
            add_folder,
            #[cfg(desktop)]
            remove_folder,
            load_state,
            save_state,
            downloads::list_downloads,
            downloads::download_track,
            downloads::cancel_download,
            downloads::remove_download,
            cache::list_cached,
            cache::cache_track,
            cache::uncache_track,
            cache::clear_cache,
            settings::get_settings,
            #[cfg(desktop)]
            settings::pick_download_dir,
            #[cfg(desktop)]
            settings::reset_download_dir,
            #[cfg(desktop)]
            settings::open_download_dir,
            settings::set_ytdlp_updates,
            updates::get_app_update,
            updates::check_app_update,
            updates::install_app_update,
            updates::set_app_updates,
            updates::take_update_failure,
            providers::search_provider,
            providers::resolve_stream,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
