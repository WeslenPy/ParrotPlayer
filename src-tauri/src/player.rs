//! Bridge to the Android playback service (`PlayerPlugin.kt`).
//!
//! The interface talks to the plugin directly. Rust only needs it to find the
//! music that Android has already indexed and to know the network in use.

use std::path::PathBuf;

use serde::Deserialize;
use tauri::{
    Manager, Wry,
    plugin::{Builder, PluginHandle, TauriPlugin},
};

use crate::cache::Network;

pub struct Player(PluginHandle<Wry>);

#[derive(Deserialize)]
struct Access {
    granted: bool,
}

#[derive(Deserialize)]
struct AudioFiles {
    paths: Vec<PathBuf>,
}

#[derive(Deserialize)]
struct Connection {
    kind: Network,
}

impl Player {
    pub async fn network(&self) -> Network {
        self.0
            .run_mobile_plugin_async::<Connection>("network", ())
            .await
            .map_or(Network::None, |c| c.kind)
    }

    pub fn has_audio_access(&self) -> bool {
        self.0
            .run_mobile_plugin::<Access>("audioAccess", ())
            .is_ok_and(|a| a.granted)
    }

    pub fn audio_files(&self) -> Result<Vec<PathBuf>, String> {
        self.0
            .run_mobile_plugin::<AudioFiles>("audioFiles", ())
            .map(|files| files.paths)
            .map_err(|e| e.to_string())
    }
}

pub fn init() -> TauriPlugin<Wry> {
    Builder::new("player")
        .setup(|app, api| {
            let handle = api.register_android_plugin("com.parrotplayer.app", "PlayerPlugin")?;
            app.manage(Player(handle));
            Ok(())
        })
        .build()
}
