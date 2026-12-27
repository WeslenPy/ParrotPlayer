//! JSON persistence inside the app data directory.

use std::{fs, path::Path};

use serde::{Serialize, de::DeserializeOwned};

/// Reads a JSON file. A missing file yields the default value; a corrupt one is
/// kept aside as `*.corrupt` so that user data is never silently overwritten.
pub fn read_json<T: DeserializeOwned + Default>(path: &Path) -> T {
    let Ok(bytes) = fs::read(path) else {
        return T::default();
    };
    serde_json::from_slice(&bytes).unwrap_or_else(|error| {
        eprintln!("{} is corrupt: {error}", path.display());
        let _ = fs::rename(path, path.with_extension("corrupt"));
        T::default()
    })
}

/// Writes through a temporary file so a crash cannot truncate existing data.
pub fn write_json<T: Serialize>(path: &Path, value: &T) -> Result<(), String> {
    let temporary = path.with_extension("tmp");
    let bytes = serde_json::to_vec(value).map_err(|e| e.to_string())?;
    fs::write(&temporary, bytes).map_err(|e| e.to_string())?;
    fs::rename(&temporary, path).map_err(|e| e.to_string())
}

/// FNV-1a: small and stable between releases, which matters because the result
/// is persisted in track ids and cover file names.
pub fn stable_hash(bytes: &[u8]) -> String {
    let hash = bytes.iter().fold(0xcbf2_9ce4_8422_2325_u64, |hash, byte| {
        (hash ^ u64::from(*byte)).wrapping_mul(0x0100_0000_01b3)
    });
    format!("{hash:016x}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hash_matches_fnv1a_reference() {
        assert_eq!(stable_hash(b""), "cbf29ce484222325");
        assert_eq!(stable_hash(b"a"), "af63dc4c8601ec8c");
    }

    #[test]
    fn corrupt_file_is_preserved() {
        let dir = std::env::temp_dir().join(format!("parrot-storage-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("state.json");
        fs::write(&path, "{broken").unwrap();
        assert_eq!(read_json::<Vec<String>>(&path), Vec::<String>::new());
        assert_eq!(
            fs::read_to_string(path.with_extension("corrupt")).unwrap(),
            "{broken"
        );
        write_json(&path, &vec!["ok"]).unwrap();
        assert_eq!(read_json::<Vec<String>>(&path), vec!["ok"]);
        fs::remove_dir_all(dir).unwrap();
    }
}
