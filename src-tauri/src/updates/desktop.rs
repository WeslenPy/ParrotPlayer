//! Installers of the GitHub releases, signed with the key of the updater.

use std::time::Duration;

use tauri::{AppHandle, Manager};
use tauri_plugin_updater::{Error, Update, Updater, UpdaterExt};

use super::Store;

/// Enough for the largest package on a slow connection.
const TIMEOUT: Duration = Duration::from_secs(3600);

fn explain(error: Error) -> String {
    match error {
        Error::Reqwest(_) | Error::Network(_) => "Sem conexão com o GitHub".into(),
        Error::ReleaseNotFound => "As versões do GitHub não estão disponíveis agora".into(),
        Error::Minisign(_) | Error::SignatureUtf8(_) | Error::SignedVersionMismatch { .. } => {
            "O pacote baixado não é autêntico e foi descartado".into()
        }
        error => error.to_string(),
    }
}

fn updater(app: &AppHandle) -> Result<Updater, String> {
    app.updater_builder()
        .configure_client(|client| {
            client
                .connect_timeout(Duration::from_secs(15))
                .read_timeout(Duration::from_secs(30))
        })
        .build()
        .map_err(explain)
}

pub async fn find(app: &AppHandle, _asked: bool) -> Result<Option<Update>, String> {
    updater(app)?.check().await.map_err(explain)
}

/// The signature is checked before anything is written.
pub async fn fetch(
    _app: &AppHandle,
    store: &Store,
    update: Update,
    _asked: bool,
) -> Result<(), String> {
    let bytes = tokio::time::timeout(TIMEOUT, update.download(|_, _| {}, || {}))
        .await
        .map_err(|_| "O download demorou demais")?
        .map_err(explain)?;
    tokio::fs::write(store.partial(&update.version)?, bytes)
        .await
        .map_err(|e| e.to_string())?;
    store.keep(&update.version, update.raw_json)
}

/// The package on disk, if it is authentic and newer than the running version.
fn restore(app: &AppHandle, store: &Store) -> Option<(Update, Vec<u8>)> {
    let (path, release) = store.package()?;
    let update = updater(app).ok()?.restore_update(release).ok()??;
    let bytes = std::fs::read(path).ok()?;
    update.verify(&bytes).ok()?;
    Some((update, bytes))
}

pub async fn stored(app: &AppHandle, store: &Store) -> Option<String> {
    restore(app, store).map(|(update, _)| update.version)
}

/// Only the user decides when to install on a computer.
pub async fn offer(_app: &AppHandle, _store: &Store) {}

#[cfg(windows)]
fn is_msi() -> bool {
    use tauri::utils::{config::BundleType, platform::bundle_type};
    bundle_type() == Some(BundleType::Msi)
}

/// Windows ends the app here and the installer opens it again.
pub async fn install(app: &AppHandle, store: &Store) -> Result<(), String> {
    let (update, bytes) =
        restore(app, store).ok_or("O pacote baixado não está mais disponível. Procure de novo.")?;
    #[cfg(windows)]
    if is_msi() {
        let (app, dir) = (app.clone(), store.dir.clone());
        return tauri::async_runtime::spawn_blocking(move || {
            let verify = |bytes: &[u8]| update.verify(bytes).map_err(explain);
            super::msi::install(&dir, &update.version, &bytes, verify, || {
                super::msi::stop_ytdlp();
                app.cleanup_before_exit();
                std::process::exit(0);
            })
        })
        .await
        .map_err(|e| e.to_string())?;
    }
    tauri::async_runtime::spawn_blocking(move || update.install(bytes))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|error| {
            // The updater hides it before starting the installer.
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
            }
            explain(error)
        })?;
    app.restart()
}
