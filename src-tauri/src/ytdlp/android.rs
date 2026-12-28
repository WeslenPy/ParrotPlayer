//! Bridge to the yt-dlp that runs inside the Android app (`YtDlpPlugin.kt`).

use std::{
    sync::atomic::{AtomicU64, Ordering},
    time::Duration,
};

use serde::Deserialize;
use serde_json::{Value, json};
use tauri::{
    Manager, Wry,
    plugin::{Builder, PluginHandle, TauriPlugin, mobile::PluginInvokeError},
};

use super::{COMMON_ARGS, TOO_SLOW, UPDATE_TIMEOUT, explain};

/// The library offers QuickJS, which takes over half a minute to solve what
/// YouTube asks. Without it yt-dlp uses clients that ask nothing, as on desktop.
const NO_JAVASCRIPT: &str = "--no-js-runtimes";

pub struct YtDlp {
    plugin: PluginHandle<Wry>,
    last_id: AtomicU64,
}

#[derive(Deserialize)]
struct Output {
    out: String,
}

/// Stops the run when the caller gives up on it, as dropping a process does on
/// desktop.
struct Running {
    plugin: PluginHandle<Wry>,
    id: String,
    finished: bool,
}

impl Drop for Running {
    fn drop(&mut self) {
        if self.finished {
            return;
        }
        let (plugin, id) = (self.plugin.clone(), std::mem::take(&mut self.id));
        tauri::async_runtime::spawn(async move {
            let _ = plugin
                .run_mobile_plugin_async::<Value>("cancel", json!({ "id": id }))
                .await;
        });
    }
}

impl YtDlp {
    /// Runs yt-dlp and returns its standard output.
    pub async fn run(&self, args: &[&str], timeout: Duration) -> Result<Vec<u8>, String> {
        self.start("run", args, timeout).await
    }

    /// Unpacks Python ahead of the first search, which would have to wait.
    pub(super) async fn prepare(&self) -> Result<(), String> {
        self.plugin
            .run_mobile_plugin_async::<Value>("prepare", ())
            .await
            .map(|_| ())
            .map_err(|e| e.to_string())
    }

    /// yt-dlp checks the hash of the new file by itself.
    pub(super) async fn update(&self) -> Result<(), String> {
        self.start("update", &["-U"], UPDATE_TIMEOUT).await?;
        Ok(())
    }

    async fn start(
        &self,
        command: &str,
        args: &[&str],
        timeout: Duration,
    ) -> Result<Vec<u8>, String> {
        let mut running = Running {
            plugin: self.plugin.clone(),
            id: self.last_id.fetch_add(1, Ordering::Relaxed).to_string(),
            finished: false,
        };
        let args = [COMMON_ARGS.as_slice(), &[NO_JAVASCRIPT], args].concat();
        let payload = json!({ "id": running.id, "args": args });
        let run = self
            .plugin
            .run_mobile_plugin_async::<Output>(command, payload);
        let result = tokio::time::timeout(timeout, run)
            .await
            .map_err(|_| TOO_SLOW)?;
        running.finished = true;
        match result {
            Ok(output) => Ok(output.out.into_bytes()),
            Err(PluginInvokeError::InvokeRejected(error)) => {
                Err(explain(&error.message.unwrap_or_default()))
            }
            Err(error) => Err(error.to_string()),
        }
    }
}

pub fn init() -> TauriPlugin<Wry> {
    Builder::new("ytdlp")
        .setup(|app, api| {
            let plugin = api.register_android_plugin("com.parrotplayer.app", "YtDlpPlugin")?;
            app.manage(YtDlp {
                plugin,
                last_id: AtomicU64::default(),
            });
            Ok(())
        })
        .build()
}
