//! APKs of the GitHub releases, installed by `UpdaterPlugin.kt`.

use std::time::Duration;

use reqwest::Client;
use serde_json::{Value, json};
use tauri::{
    AppHandle, Manager, Wry,
    plugin::{Builder, PluginHandle, TauriPlugin, mobile::PluginInvokeError},
};
use tokio::io::AsyncWriteExt;

use super::{
    LATEST, Store,
    apk::{ARCH, Apk, Release, is_newer},
};
use crate::{
    cache::Network,
    downloads::{Temporary, describe},
    player::Player,
    settings::Settings,
};

const WAITING_WIFI: &str = "Esperando uma rede Wi-Fi";

pub struct Installer(PluginHandle<Wry>);

pub struct Found {
    pub version: String,
    apk: Apk,
}

fn client() -> Result<Client, String> {
    Client::builder()
        .connect_timeout(Duration::from_secs(15))
        .read_timeout(Duration::from_secs(30))
        .build()
        .map_err(describe)
}

/// The size of an APK is only spent on mobile data when the user asks.
async fn may_use_network(app: &AppHandle, asked: bool) -> bool {
    asked || app.state::<Player>().network().await == Network::Wifi
}

pub async fn find(app: &AppHandle, asked: bool) -> Result<Option<Found>, String> {
    if !may_use_network(app, asked).await {
        return Err(WAITING_WIFI.into());
    }
    let release = client()?
        .get(format!("{LATEST}/android.json"))
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(describe)?
        .json::<Release>()
        .await
        .map_err(describe)?;
    let version = release.version.clone();
    if !is_newer(&version, &app.package_info().version.to_string()) {
        return Ok(None);
    }
    let apk = release
        .apk(ARCH)
        .ok_or("A versão nova não tem um APK para este aparelho")?;
    Ok(Some(Found { version, apk }))
}

pub async fn fetch(
    app: &AppHandle,
    store: &Store,
    Found { version, apk }: Found,
    asked: bool,
) -> Result<(), String> {
    let partial = Temporary(store.partial(&version)?);
    let mut response = client()?
        .get(&apk.url)
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(describe)?;
    let mut file = tokio::fs::File::create(&partial.0)
        .await
        .map_err(|e| e.to_string())?;
    let mut unchecked = 0;
    while let Some(chunk) = response.chunk().await.map_err(describe)? {
        file.write_all(&chunk).await.map_err(|e| e.to_string())?;
        unchecked += chunk.len();
        // The phone may have left the Wi-Fi in the middle.
        if unchecked > 1 << 20 {
            unchecked = 0;
            if !may_use_network(app, asked).await {
                return Err(WAITING_WIFI.into());
            }
        }
    }
    file.flush().await.map_err(|e| e.to_string())?;
    drop(file);

    let (path, expected) = (partial.0.clone(), apk.clone());
    let whole = tauri::async_runtime::spawn_blocking(move || expected.matches(&path))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())?;
    if !whole {
        return Err("O pacote baixado chegou danificado e foi descartado".into());
    }
    let release = json!({ "version": version, "apk": apk });
    store.keep(&version, release)
}

pub async fn stored(app: &AppHandle, store: &Store) -> Option<String> {
    let (path, release) = store.package()?;
    let version = release["version"].as_str()?.to_owned();
    let apk: Apk = serde_json::from_value(release["apk"].clone()).ok()?;
    let newer = is_newer(&version, &app.package_info().version.to_string());
    (newer && apk.matches(&path).ok()?).then_some(version)
}

async fn call(app: &AppHandle, command: &str, payload: Value) -> Result<(), String> {
    let plugin = app.state::<Installer>().0.clone();
    match plugin
        .run_mobile_plugin_async::<Value>(command, payload)
        .await
    {
        Ok(_) => Ok(()),
        Err(PluginInvokeError::InvokeRejected(error)) => {
            Err(error.message.unwrap_or_else(|| "Falha desconhecida".into()))
        }
        Err(error) => Err(error.to_string()),
    }
}

/// Lets the system install it while the app is not in use, or takes that back.
pub async fn offer(app: &AppHandle, store: &Store) {
    let path = store
        .package()
        .filter(|_| app.state::<Settings>().app_updates())
        .map(|(path, _)| path);
    if let Err(error) = call(app, "offer", json!({ "path": path })).await {
        eprintln!("could not offer the update: {error}");
    }
}

/// Returns without an error when the user gives up.
pub async fn install(app: &AppHandle, store: &Store) -> Result<(), String> {
    let (path, _) = store
        .package()
        .ok_or("O pacote baixado não está mais disponível. Procure de novo.")?;
    call(app, "install", json!({ "path": path })).await
}

/// The app is not replaced in the middle of a download.
pub fn set_downloading(app: &AppHandle, downloading: bool) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let _ = call(&app, "downloading", json!({ "active": downloading })).await;
    });
}

pub fn init() -> TauriPlugin<Wry> {
    Builder::new("app-updater")
        .setup(|app, api| {
            let handle = api.register_android_plugin("com.parrotplayer.app", "UpdaterPlugin")?;
            app.manage(Installer(handle));
            Ok(())
        })
        .build()
}
