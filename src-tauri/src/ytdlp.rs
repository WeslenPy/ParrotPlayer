//! Runs the yt-dlp executable that ships with the app and keeps it up to date.
//!
//! The bundled file may be read-only and belongs to the installer, so updates
//! are applied to a copy in the app data directory.

use std::{
    path::{Path, PathBuf},
    process::Stdio,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use tokio::process::Command;

use crate::settings::Settings;

/// How often to see whether an update is due.
const TICK: Duration = Duration::from_secs(600);

/// Shortest time between two attempts to update.
const RETRY: Duration = Duration::from_secs(3600);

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

    /// Runs for as long as the app is open. Sites change often and break old
    /// versions, so new ones are looked for at the interval set by the user.
    pub async fn keep_updated(&self, settings: &Settings) {
        if let Err(error) = self.refresh_copy(false).await {
            eprintln!("could not copy yt-dlp: {error}");
        }
        let mut attempted: Option<Instant> = None;
        loop {
            // After a failure, such as being offline, wait before insisting.
            if settings.ytdlp_check_due(now()) && attempted.is_none_or(|t| t.elapsed() >= RETRY) {
                attempted = Some(Instant::now());
                let result = match self.update().await {
                    Ok(()) => settings.ytdlp_checked(now()),
                    Err(error) => Err(error),
                };
                if let Err(error) = result {
                    eprintln!("yt-dlp update failed: {error}");
                }
            }
            // Short waits against the clock, because a long one would not
            // count the time that the computer spends asleep.
            let _ = tokio::time::timeout(TICK, settings.interval_changed.notified()).await;
        }
    }

    /// yt-dlp checks the signature of the new file by itself.
    async fn update(&self) -> Result<(), String> {
        self.refresh_copy(true).await?;
        if self.own.is_file() {
            execute(&self.own, &["-U"], Duration::from_secs(1800)).await?;
        }
        Ok(())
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

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs())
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
        .args(["--ignore-config", "--no-warnings", "--socket-timeout", "15"])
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
        .map_err(|_| "O yt-dlp demorou demais para responder".to_string())?
        .map_err(|e| format!("Não foi possível executar o yt-dlp: {e}"))?;
    if output.status.success() {
        Ok(output.stdout)
    } else {
        Err(explain(&String::from_utf8_lossy(&output.stderr)))
    }
}

/// Turns yt-dlp's error output into something short for the user.
fn explain(stderr: &str) -> String {
    let error = stderr
        .lines()
        .rev()
        .find_map(|line| line.trim().strip_prefix("ERROR: "))
        .unwrap_or("falha desconhecida");
    let known = [
        (
            "not a bot",
            "O YouTube bloqueou temporariamente esta conexão",
        ),
        ("confirm your age", "Faixa com restrição de idade"),
        ("Private video", "Este vídeo é privado"),
        ("Video unavailable", "Vídeo indisponível"),
        ("DRM", "Faixa protegida por DRM"),
        (
            "Requested format is not available",
            "Nenhum áudio completo disponível",
        ),
        ("Unable to download", "Sem conexão com o servidor"),
    ];
    known
        .iter()
        .find(|(text, _)| error.contains(text))
        .map_or_else(|| format!("yt-dlp: {error}"), |(_, m)| (*m).to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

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

    #[test]
    fn explains_the_last_error() {
        let stderr = "noise\nERROR: [youtube] abc: Video unavailable. Gone\n";
        assert_eq!(explain(stderr), "Vídeo indisponível");
        assert_eq!(explain("ERROR: odd"), "yt-dlp: odd");
        assert_eq!(explain(""), "yt-dlp: falha desconhecida");
    }
}
