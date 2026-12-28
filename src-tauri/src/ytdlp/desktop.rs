//! Runs the yt-dlp executable that ships with the app.
//!
//! The bundled file may be read-only and belongs to the installer, so updates
//! are applied to a copy in the app data directory.

use std::{
    path::{Path, PathBuf},
    process::Stdio,
    time::Duration,
};

use tokio::process::Command;

use super::{COMMON_ARGS, TOO_SLOW, UPDATE_TIMEOUT, explain};

const EXECUTABLE: &str = if cfg!(windows) {
    "yt-dlp.exe"
} else {
    "yt-dlp"
};

/// Name given by `externalBin`. The prefix avoids clashing with the yt-dlp
/// package of Linux distributions, as both end up in `/usr/bin`.
const BUNDLED: &str = if cfg!(windows) {
    "parrotplayer-yt-dlp.exe"
} else {
    "parrotplayer-yt-dlp"
};

pub struct YtDlp {
    /// Our updatable copy.
    own: PathBuf,
    bundled: Option<PathBuf>,
}

impl YtDlp {
    pub fn new(data_dir: &Path) -> Self {
        Self {
            own: data_dir.join("bin").join(EXECUTABLE),
            bundled: std::env::current_exe()
                .ok()
                .map(|exe| exe.with_file_name(BUNDLED)),
        }
    }

    /// The PATH is a last resort, for when an antivirus removes the others.
    fn executable(&self) -> Option<PathBuf> {
        let path = std::env::var_os("PATH").unwrap_or_default();
        std::iter::once(self.own.clone())
            .chain(self.bundled.clone())
            .chain(std::env::split_paths(&path).map(|dir| dir.join(EXECUTABLE)))
            .find(|file| file.is_file())
    }

    /// Runs yt-dlp and returns its standard output.
    pub async fn run(&self, args: &[&str], timeout: Duration) -> Result<Vec<u8>, String> {
        let executable = self.executable().ok_or(
            "O yt-dlp, que acompanha o aplicativo, não foi encontrado. Reinstale o ParrotPlayer.",
        )?;
        execute(&executable, args, timeout).await
    }

    /// yt-dlp checks the signature of the new file by itself.
    pub(super) async fn update(&self) -> Result<(), String> {
        self.refresh_copy(true).await?;
        if self.own.is_file() {
            execute(&self.own, &["-U"], UPDATE_TIMEOUT).await?;
        }
        Ok(())
    }

    /// Nothing is copied before the first update.
    pub(super) async fn prepare(&self) -> Result<(), String> {
        self.refresh_copy(false).await
    }

    /// Replaces our copy when the app brings a newer version, as happens after
    /// the app itself is updated. `create` makes the copy if there is none.
    async fn refresh_copy(&self, create: bool) -> Result<(), String> {
        let Some(bundled) = self.bundled.as_ref().filter(|file| file.is_file()) else {
            return Ok(());
        };
        let outdated = if self.own.is_file() {
            // A copy that does not run has no version, which sorts first.
            version(bundled).await > version(&self.own).await
        } else {
            create
        };
        if !outdated {
            return Ok(());
        }
        let partial = self.own.with_extension("part");
        let copied = async {
            if let Some(dir) = self.own.parent() {
                tokio::fs::create_dir_all(dir).await?;
            }
            tokio::fs::copy(bundled, &partial).await?;
            tokio::fs::rename(&partial, &self.own).await
        }
        .await;
        if copied.is_err() {
            let _ = tokio::fs::remove_file(&partial).await;
        }
        copied.map_err(|e| e.to_string())
    }
}

/// Versions are dates such as `2026.01.31`, so they sort as text.
async fn version(executable: &Path) -> Option<String> {
    let output = execute(executable, &["--version"], Duration::from_secs(60))
        .await
        .ok()?;
    Some(String::from_utf8_lossy(&output).trim().to_owned())
}

async fn execute(executable: &Path, args: &[&str], timeout: Duration) -> Result<Vec<u8>, String> {
    let mut command = Command::new(executable);
    command
        .args(COMMON_ARGS)
        .args(args)
        .stdin(Stdio::null())
        .kill_on_drop(true);
    #[cfg(windows)]
    {
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    let output = tokio::time::timeout(timeout, command.output())
        .await
        .map_err(|_| TOO_SLOW)?
        .map_err(|e| format!("Não foi possível executar o yt-dlp: {e}"))?;
    if output.status.success() {
        Ok(output.stdout)
    } else {
        Err(explain(&String::from_utf8_lossy(&output.stderr)))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{settings::Settings, ytdlp::now};

    #[test]
    #[ignore = "needs network"]
    fn live_update_is_recorded() {
        let dir = std::env::temp_dir().join(format!("parrot-update-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let settings = Settings::open(&dir);
        let ytdlp = YtDlp {
            own: dir.join("bin").join(EXECUTABLE),
            bundled: bundled(),
        };
        tauri::async_runtime::block_on(async {
            // The updater never returns, so give it time for one round.
            let round = ytdlp.keep_updated(&settings);
            let _ = tokio::time::timeout(Duration::from_secs(40), round).await;
            assert!(version(&ytdlp.own).await.is_some());
        });
        assert!(!settings.ytdlp_check_due(now()));
        std::fs::remove_dir_all(dir).unwrap();
    }

    /// Placed by `scripts/fetch-ytdlp.mjs`.
    fn bundled() -> Option<PathBuf> {
        let binaries = Path::new(env!("CARGO_MANIFEST_DIR")).join("binaries");
        std::fs::read_dir(binaries)
            .unwrap()
            .map(|entry| entry.unwrap().path())
            .find(|file| file.to_string_lossy().contains(std::env::consts::ARCH))
    }

    #[test]
    fn copies_the_bundled_version_when_needed() {
        let dir = std::env::temp_dir().join(format!("parrot-ytdlp-{}", std::process::id()));
        let ytdlp = YtDlp {
            own: dir.join("bin").join(EXECUTABLE),
            bundled: bundled(),
        };
        tauri::async_runtime::block_on(async {
            // Without updates the bundled file is used where it is.
            ytdlp.refresh_copy(false).await.unwrap();
            assert!(!ytdlp.own.exists());
            assert_eq!(ytdlp.executable(), ytdlp.bundled);

            ytdlp.refresh_copy(true).await.unwrap();
            assert_eq!(ytdlp.executable().as_ref(), Some(&ytdlp.own));
            assert!(version(&ytdlp.own).await.is_some());

            // A damaged copy is replaced even with updates turned off.
            std::fs::write(&ytdlp.own, "broken").unwrap();
            ytdlp.refresh_copy(false).await.unwrap();
            assert!(version(&ytdlp.own).await.is_some());
        });
        std::fs::remove_dir_all(dir).unwrap();
    }
}
