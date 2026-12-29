//! What a release offers to Android (`android.json`), written by
//! `scripts/release-manifest.mjs`.

use std::{collections::HashMap, fs::File, io, path::Path};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Apk {
    pub url: String,
    pub size: u64,
    sha256: String,
}

#[derive(Deserialize)]
pub struct Release {
    pub version: String,
    files: HashMap<String, Apk>,
}

/// Name of each architecture in the release.
pub const ARCH: &str = if cfg!(target_arch = "aarch64") {
    "arm64"
} else if cfg!(target_arch = "arm") {
    "arm"
} else {
    "x86_64"
};

/// Three numbers. Also keeps anything else out of file names.
fn numbers(version: &str) -> Option<[u32; 3]> {
    let parts: Vec<u32> = version
        .split('.')
        .map(|part| part.parse().ok())
        .collect::<Option<_>>()?;
    parts.try_into().ok()
}

pub fn is_newer(version: &str, current: &str) -> bool {
    numbers(version).is_some_and(|new| numbers(current).is_some_and(|old| new > old))
}

impl Release {
    pub fn apk(mut self, arch: &str) -> Option<Apk> {
        self.files
            .remove(arch)
            .or_else(|| self.files.remove("universal"))
    }
}

impl Apk {
    /// Whether the file arrived whole. Who made it is checked by Android, which
    /// refuses an update signed by someone else.
    pub fn matches(&self, path: &Path) -> io::Result<bool> {
        let mut file = File::open(path)?;
        if file.metadata()?.len() != self.size {
            return Ok(false);
        }
        let mut hasher = Sha256::new();
        io::copy(&mut file, &mut hasher)?;
        let hash: String = hasher
            .finalize()
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect();
        Ok(hash.eq_ignore_ascii_case(&self.sha256))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_versions_by_number() {
        assert!(is_newer("0.1.10", "0.1.9"));
        assert!(is_newer("1.0.0", "0.9.9"));
        assert!(!is_newer("0.1.9", "0.1.9"));
        assert!(!is_newer("0.1.8", "0.1.9"));
        assert!(!is_newer("../../1.0.0", "0.1.9"));
        assert!(!is_newer("9.0", "0.1.9"));
    }

    #[test]
    fn falls_back_to_the_universal_apk() {
        let release = |arch: &str| -> Release {
            let file = r#"{"url":"https://x/a.apk","size":1,"sha256":""}"#;
            serde_json::from_str(&format!(
                r#"{{"version":"1.0.0","files":{{"{arch}":{file}}}}}"#
            ))
            .unwrap()
        };
        assert!(release("arm64").apk("arm64").is_some());
        assert!(release("universal").apk("arm64").is_some());
        assert!(release("arm").apk("arm64").is_none());
    }

    #[test]
    fn refuses_a_damaged_file() {
        let path = std::env::temp_dir().join(format!("parrot-apk-{}", std::process::id()));
        std::fs::write(&path, "abc").unwrap();
        let mut apk = Apk {
            url: String::new(),
            size: 3,
            sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad".into(),
        };
        assert!(apk.matches(&path).unwrap());
        std::fs::write(&path, "abd").unwrap();
        assert!(!apk.matches(&path).unwrap());
        std::fs::write(&path, "abc").unwrap();
        apk.size = 4;
        assert!(!apk.matches(&path).unwrap());
        std::fs::remove_file(path).unwrap();
    }
}
