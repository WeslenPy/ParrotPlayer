//! Runs yt-dlp and keeps it up to date. How it is stored and started depends
//! on the system.

use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use crate::settings::Settings;

#[cfg(target_os = "android")]
mod android;
#[cfg(desktop)]
mod desktop;

#[cfg(target_os = "android")]
pub use android::{YtDlp, init};
#[cfg(desktop)]
pub use desktop::YtDlp;

/// How often to see whether an update is due.
const TICK: Duration = Duration::from_secs(600);

/// Shortest time between two attempts to update.
const RETRY: Duration = Duration::from_secs(3600);

const UPDATE_TIMEOUT: Duration = Duration::from_secs(1800);

const COMMON_ARGS: [&str; 4] = ["--ignore-config", "--no-warnings", "--socket-timeout", "15"];

const TOO_SLOW: &str = "O yt-dlp demorou demais para responder";

impl YtDlp {
    /// Runs for as long as the app is open. Sites change often and break old
    /// versions, so new ones are looked for at the interval set by the user.
    pub async fn keep_updated(&self, settings: &Settings) {
        if let Err(error) = self.prepare().await {
            eprintln!("could not prepare yt-dlp: {error}");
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
}

pub fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs())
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
        ("HTTP Error 403", "O site recusou o acesso a esta faixa"),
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
    fn explains_the_last_error() {
        let stderr = "noise\nERROR: [youtube] abc: Video unavailable. Gone\n";
        assert_eq!(explain(stderr), "Vídeo indisponível");
        assert_eq!(explain("ERROR: odd"), "yt-dlp: odd");
        assert_eq!(explain(""), "yt-dlp: falha desconhecida");
    }
}
