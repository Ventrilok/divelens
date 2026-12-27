//! The guided tours the diver has seen: the screens whose tour no longer
//! starts by itself. Their own small file, not the settings': an older stable
//! version would drop a field it does not know, and an import would replace it.

use std::path::Path;

use tauri::AppHandle;

use crate::files::{config_dir, read_json, write_json};

/// A JSON array of screen names, as the front end names them.
const FILE: &str = "tours-seen.json";

/// A missing or unreadable file counts as no tour seen.
fn load(dir: &Path) -> Vec<String> {
    read_json(&dir.join(FILE))
}

fn save(dir: &Path, seen: &[String]) -> std::io::Result<()> {
    write_json(dir, FILE, &seen)
}

#[tauri::command]
pub(crate) fn seen_tours(app: AppHandle) -> Vec<String> {
    load(&config_dir(&app))
}

#[tauri::command]
pub(crate) fn save_seen_tours(app: AppHandle, seen: Vec<String>) -> Result<(), String> {
    save(&config_dir(&app), &seen).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> std::path::PathBuf {
        let dir =
            std::env::temp_dir().join(format!("divelens-tours-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        dir
    }

    #[test]
    fn the_tours_seen_are_read_back() {
        let dir = temp_dir("round-trip");
        let seen = vec!["scope".to_string(), "dives".to_string()];
        save(&dir, &seen).unwrap();
        assert_eq!(load(&dir), seen);
    }

    #[test]
    fn a_missing_or_broken_file_counts_as_no_tour_seen() {
        let dir = temp_dir("broken");
        assert!(load(&dir).is_empty());
        std::fs::create_dir_all(&dir).unwrap();
        for broken in ["not json", "{\"scope\": true}", "[1, 2]"] {
            std::fs::write(dir.join(FILE), broken).unwrap();
            assert!(load(&dir).is_empty(), "{broken}");
        }
    }
}
