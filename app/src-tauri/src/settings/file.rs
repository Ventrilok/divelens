//! App settings (spec F2), stored as one versioned JSON file in the app config
//! folder. Unknown fields are ignored and a missing or unreadable field takes
//! its default, so older and newer files both load without losing the rest
//! (spec F11: a file from another version stays usable). A setting that left
//! the app is simply no longer read: "depthToAltitude" (copy depth to GPS
//! altitude) became an option of each run of the journey (spec F7).

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use divelens_core::apps::{self, DiveApp, Os};
use divelens_core::macdive;
use divelens_core::tags::{DepthUnit, TempUnit, Units};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Deserializer, Serialize};

pub const FILE_NAME: &str = "settings.json";
/// 4: one location per application, in `source.locations`; the diver chosen
/// for each, in `source.divers` (added without a new version: a file without
/// it reads as no choice). The appearance came the same way: a file without it
/// reads as automatic.
const CURRENT_VERSION: u32 = 4;

/// Name of the collection set "Create collections" uses by default
/// (compatibility contract: never translated, never renamed).
pub const DEFAULT_GROUP: &str = "Dive Lens";

/// Serializes every read-modify-write of the settings file.
static LOCK: Mutex<()> = Mutex::new(());

/// A field that does not read (value from a newer version, wrong type) takes
/// its default instead of making the whole file unreadable.
fn lenient<'de, D, T>(d: D) -> Result<T, D::Error>
where
    D: Deserializer<'de>,
    T: DeserializeOwned + Default,
{
    let value = serde_json::Value::deserialize(d)?;
    Ok(T::deserialize(value).unwrap_or_default())
}

/// The dive application chosen, and the log location and the diver chosen
/// for each application (spec F2: switching back finds the previous location
/// again).
/// Applications are those of `divelens_core::apps`, named by their id.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Source {
    /// Id of the application chosen. Kept as it is when this computer lacks
    /// it (settings from a Mac on Windows) or this version does not know it:
    /// the application in use is then another one ([`Source::app`]).
    pub kind: String,
    /// Location chosen for each application, by id; an application without
    /// one uses its standard location. Those of applications this version
    /// does not know are kept.
    pub locations: BTreeMap<String, PathBuf>,
    /// Diver chosen for each application, by id: whose dives its log shows
    /// when it holds several. May name somebody no longer in the log. Those
    /// of applications this version does not know are kept.
    pub divers: BTreeMap<String, String>,
}

/// Where versions 1 to 3 of the file kept each application's location, one
/// field per application (`path`: version 2, when MacDive was the only
/// application). Read, never written; never grows: applications added later
/// only exist in `locations`.
const OLD_LOCATIONS: [(&str, &str); 3] = [
    ("macDivePath", "macDive"),
    ("path", "macDive"),
    ("subsurfacePath", "subsurface"),
];

impl Default for Source {
    fn default() -> Self {
        Source {
            kind: apps::in_use("", Os::current()).id.into(),
            locations: BTreeMap::new(),
            divers: BTreeMap::new(),
        }
    }
}

/// Reads every version of the file. A value that does not read takes its
/// default without losing the others: a location that is not a path (`null`
/// included) is the standard one, the other locations stay; likewise for a
/// diver that is not text.
impl<'de> Deserialize<'de> for Source {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        use serde_json::Value;
        let value = Value::deserialize(d)?;
        let field = |name: &str| value.get(name);
        let kind = match field("kind").and_then(Value::as_str) {
            Some(kind) => kind.to_string(),
            None => Source::default().kind,
        };
        let mut locations: BTreeMap<String, PathBuf> = field("locations")
            .and_then(Value::as_object)
            .into_iter()
            .flatten()
            .filter_map(|(id, path)| Some((id.clone(), PathBuf::from(path.as_str()?))))
            .collect();
        for (name, id) in OLD_LOCATIONS {
            if let Some(path) = field(name).and_then(Value::as_str) {
                locations.entry(id.into()).or_insert_with(|| path.into());
            }
        }
        let divers: BTreeMap<String, String> = field("divers")
            .and_then(Value::as_object)
            .into_iter()
            .flatten()
            .filter_map(|(id, name)| Some((id.clone(), name.as_str()?.to_string())))
            .collect();
        Ok(Source {
            kind,
            locations,
            divers,
        })
    }
}

impl Source {
    /// Application in use on `os`: the one chosen, unless `os` lacks it or
    /// this version does not know it; then the first one available.
    pub fn app(&self, os: Os) -> &'static DiveApp {
        apps::in_use(&self.kind, os)
    }

    /// Location chosen for `app`; `None`: its standard location.
    pub fn location(&self, app: &DiveApp) -> Option<&PathBuf> {
        self.locations.get(app.id)
    }

    /// Chooses `app`'s location; `None`: its standard location.
    pub fn set_location(&mut self, app: &DiveApp, path: Option<PathBuf>) {
        match path {
            Some(path) => self.locations.insert(app.id.into(), path),
            None => self.locations.remove(app.id),
        };
    }

    /// Diver chosen for `app`, trimmed; `None`: no choice (a blank name
    /// counts as none).
    pub fn diver(&self, app: &DiveApp) -> Option<&str> {
        let name = self.divers.get(app.id)?.trim();
        (!name.is_empty()).then_some(name)
    }

    /// Chooses `app`'s diver; `None` or a blank name: no choice.
    #[cfg(test)]
    pub fn set_diver(&mut self, app: &DiveApp, name: Option<String>) {
        match name.as_deref().map(str::trim).filter(|n| !n.is_empty()) {
            Some(name) => self.divers.insert(app.id.into(), name.to_string()),
            None => self.divers.remove(app.id),
        };
    }
}

/// Depth unit: the dive application's, or forced.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
pub enum DepthChoice {
    #[default]
    #[serde(rename = "source")]
    Source,
    #[serde(rename = "m")]
    Metres,
    #[serde(rename = "ft")]
    Feet,
}

/// Temperature unit: the dive application's, or forced.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
pub enum TempChoice {
    #[default]
    #[serde(rename = "source")]
    Source,
    #[serde(rename = "c")]
    Celsius,
    #[serde(rename = "f")]
    Fahrenheit,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct UnitChoices {
    #[serde(deserialize_with = "lenient")]
    pub depth: DepthChoice,
    #[serde(deserialize_with = "lenient")]
    pub temp: TempChoice,
}

impl UnitChoices {
    /// Units in use, given those of the dive application.
    pub fn resolve(&self, source: Units) -> Units {
        Units {
            depth: match self.depth {
                DepthChoice::Source => source.depth,
                DepthChoice::Metres => DepthUnit::Metres,
                DepthChoice::Feet => DepthUnit::Feet,
            },
            temp: match self.temp {
                TempChoice::Source => source.temp,
                TempChoice::Celsius => TempUnit::Celsius,
                TempChoice::Fahrenheit => TempUnit::Fahrenheit,
            },
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub enum Language {
    #[default]
    System,
    En,
    Fr,
    De,
}

/// Light or dark interface (spec F2); `System` follows the system's mode.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub enum Appearance {
    #[default]
    System,
    Light,
    Dark,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub enum LogLevel {
    #[default]
    Normal,
    Detailed,
}

/// Order of the dive lists.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum DiveSort {
    Recent,
    Oldest,
    Depth,
}

/// Where the "Create collections" option puts the collections.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct CollectionsPlace {
    /// Names of the collection sets leading to the chosen one, from the
    /// catalog's root; empty for the root.
    #[serde(deserialize_with = "lenient")]
    pub parent: Vec<String>,
    /// Collection set grouping the collections inside `parent`, created when
    /// needed; empty: the collections go straight into `parent`.
    #[serde(deserialize_with = "lenient")]
    pub group: String,
}

impl Default for CollectionsPlace {
    fn default() -> Self {
        Self {
            parent: Vec::new(),
            group: DEFAULT_GROUP.into(),
        }
    }
}

impl CollectionsPlace {
    /// Group name as written: trimmed, `None` when empty.
    pub fn group_name(&self) -> Option<String> {
        let name = self.group.trim();
        (!name.is_empty()).then(|| name.to_string())
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub version: u32,
    #[serde(deserialize_with = "lenient")]
    pub source: Source,
    #[serde(deserialize_with = "lenient")]
    pub units: UnitChoices,
    #[serde(deserialize_with = "lenient")]
    pub language: Language,
    #[serde(deserialize_with = "lenient")]
    pub appearance: Appearance,
    #[serde(deserialize_with = "lenient")]
    pub collections: CollectionsPlace,
    #[serde(deserialize_with = "lenient")]
    pub log_level: LogLevel,
    /// Last order chosen on a dive list; `None` until the user (or the
    /// previous plugin's settings) chose one.
    #[serde(deserialize_with = "lenient")]
    pub dive_sort: Option<DiveSort>,
    /// The previous plugin's settings were looked at (done once).
    #[serde(deserialize_with = "lenient")]
    pub legacy_imported: bool,
    /// Look for a new version at launch, at most once a day (spec F13).
    #[serde(deserialize_with = "lenient")]
    pub check_updates: bool,
    /// Offer beta versions too (spec F13).
    #[serde(deserialize_with = "lenient")]
    pub beta_updates: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            version: CURRENT_VERSION,
            source: Source::default(),
            units: UnitChoices::default(),
            language: Language::default(),
            appearance: Appearance::default(),
            collections: CollectionsPlace::default(),
            log_level: LogLevel::default(),
            dive_sort: None,
            legacy_imported: false,
            check_updates: true,
            beta_updates: false,
        }
    }
}

/// Why a settings file chosen for import (spec F11) cannot be used.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", content = "detail", rename_all = "camelCase")]
pub enum ImportError {
    /// The file cannot be read (gone, no permission, not text).
    Unreadable(String),
    /// The file reads, but does not hold Dive Lens settings.
    NotSettings,
    /// The imported settings could not be saved.
    NotSaved(String),
    /// They name another dive log while Lightroom is being written to:
    /// nothing was changed.
    WriteInProgress,
}

/// Settings of the previous plugin (Lightroom plug-in preferences), as the
/// plugin passes them on.
#[derive(Debug, Clone, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Legacy {
    /// `MacDivePath`, possibly starting with `~`.
    pub mac_dive_path: Option<String>,
    /// `DisplayLogOrder`: `asc` or `desc`.
    pub display_log_order: Option<String>,
}

impl Settings {
    /// Loads the settings; a missing or unreadable file gives the defaults.
    pub fn load(dir: &Path) -> Self {
        let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());
        Self::read(dir)
    }

    fn read(dir: &Path) -> Self {
        let mut settings: Self = crate::files::read_json(&dir.join(FILE_NAME));
        // A file written by an older version is read as the current layout; the default already carries the current version.
        settings.version = CURRENT_VERSION;
        settings
    }

    fn write(&self, dir: &Path) -> std::io::Result<()> {
        crate::files::write_json(dir, FILE_NAME, self)
    }

    /// Changes the settings on disk and returns the result. `change` sees
    /// the file's latest content; nothing is written when it leaves the
    /// settings as they were.
    pub fn update(dir: &Path, change: impl FnOnce(&mut Self)) -> std::io::Result<Self> {
        let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let before = Self::read(dir);
        let mut after = before.clone();
        change(&mut after);
        if after != before {
            after.write(dir)?;
        }
        Ok(after)
    }

    /// Applies the fields of `patch` (a JSON object, as the Settings screen
    /// sends it) on top of these settings. Fields that do not read keep their
    /// value; `version` and `legacyImported` are never changed this way.
    pub fn patch(&mut self, patch: &serde_json::Value) {
        let Some(fields) = patch.as_object() else {
            return;
        };
        let mut current = serde_json::to_value(&*self).expect("settings serialize");
        let target = current.as_object_mut().expect("settings are an object");
        for (key, value) in fields {
            if key != "version" && key != "legacyImported" && target.contains_key(key) {
                target.insert(key.clone(), value.clone());
            }
        }
        if let Ok(next) = serde_json::from_value::<Self>(current) {
            *self = next;
        }
    }
    /// The settings as an export file (spec F11): the settings file itself,
    /// readable, without what only concerns this computer (whether the
    /// previous plugin's settings were taken over).
    pub fn to_export(&self) -> String {
        let mut value = serde_json::to_value(self).expect("settings serialize");
        if let Some(fields) = value.as_object_mut() {
            fields.remove("legacyImported");
        }
        serde_json::to_string_pretty(&value).expect("settings serialize")
    }

    /// Writes the export file at `path`.
    pub fn export(&self, path: &Path) -> std::io::Result<()> {
        std::fs::write(path, self.to_export())
    }

    /// Reads an export file, or a settings file copied from another
    /// computer, of any version: unknown fields are ignored and a field that
    /// does not read takes its default. A file without a version number is
    /// not Dive Lens settings.
    pub fn from_export(text: &str) -> Result<Self, ImportError> {
        let value: serde_json::Value = serde_json::from_str(text.trim_start_matches('\u{feff}'))
            .map_err(|_| ImportError::NotSettings)?;
        if !value.get("version").is_some_and(serde_json::Value::is_u64) {
            return Err(ImportError::NotSettings);
        }
        let mut settings: Self =
            serde_json::from_value(value).map_err(|_| ImportError::NotSettings)?;
        settings.version = CURRENT_VERSION;
        settings.legacy_imported = false;
        Ok(settings)
    }

    /// Reads the export file at `path`.
    pub fn read_export(path: &Path) -> Result<Self, ImportError> {
        let text =
            std::fs::read_to_string(path).map_err(|e| ImportError::Unreadable(e.to_string()))?;
        Self::from_export(&text)
    }

    /// Replaces every setting with imported ones. The previous plugin's
    /// settings are then never taken over: the imported file is the user's
    /// choice, which the takeover must never replace.
    pub fn replace_with(&mut self, imported: Settings) {
        *self = Settings {
            version: CURRENT_VERSION,
            legacy_imported: true,
            ..imported
        };
    }

    /// Takes over the previous plugin's settings, once: its dive-log location
    /// (when it is not the standard one and the file is still there) and its
    /// dive order. Never replaces a setting already chosen in the app. The
    /// previous plugin only read MacDive.
    pub fn take_over(&mut self, legacy: &Legacy, home: &Path, standard_path: &Path) {
        if self.legacy_imported {
            return;
        }
        self.legacy_imported = true;
        if self.source.location(&macdive::APP).is_none()
            && let Some(path) = legacy.mac_dive_path.as_deref().map(str::trim)
            && !path.is_empty()
        {
            let path = match path.strip_prefix("~/") {
                Some(rest) => home.join(rest),
                None => PathBuf::from(path),
            };
            if path != standard_path && path.is_file() {
                self.source.set_location(&macdive::APP, Some(path));
            }
        }
        if self.dive_sort.is_none() {
            self.dive_sort = match legacy.display_log_order.as_deref() {
                Some("asc") => Some(DiveSort::Oldest),
                Some("desc") => Some(DiveSort::Recent),
                _ => None,
            };
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use divelens_core::subsurface;

    fn dir(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("divelens-settings-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        dir
    }

    #[test]
    fn defaults() {
        let s = Settings::default();
        assert_eq!(s.collections.parent, Vec::<String>::new());
        assert_eq!(s.collections.group, "Dive Lens");
        assert_eq!(s.units, UnitChoices::default());
        assert_eq!(s.language, Language::System);
        assert_eq!(s.log_level, LogLevel::Normal);
        assert_eq!(s.dive_sort, None);
        assert!(s.check_updates);
    }

    #[test]
    fn missing_file_gives_defaults_and_save_round_trips() {
        let dir = dir("roundtrip");
        assert_eq!(Settings::load(&dir), Settings::default());
        let saved = Settings::update(&dir, |s| {
            s.units.depth = DepthChoice::Feet;
            s.language = Language::Fr;
            s.collections.parent = vec!["Trips".into(), "2026".into()];
            s.dive_sort = Some(DiveSort::Depth);
        })
        .unwrap();
        assert_eq!(Settings::load(&dir), saved);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn version_1_file_keeps_its_source() {
        let dir = dir("v1");
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(
            dir.join(FILE_NAME),
            r#"{"version":1,"source":{"kind":"macDive","path":"/Dives/MacDive.sqlite"}}"#,
        )
        .unwrap();
        let s = Settings::load(&dir);
        assert_eq!(s.version, CURRENT_VERSION);
        assert_eq!(
            s.source.location(&macdive::APP).map(PathBuf::as_path),
            Some(Path::new("/Dives/MacDive.sqlite"))
        );
        assert_eq!(s.collections.group, "Dive Lens");
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn version_3_file_keeps_both_locations_and_is_saved_as_version_4() {
        let dir = dir("v3");
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(
            dir.join(FILE_NAME),
            r#"{"version":3,"source":{"kind":"subsurface","macDivePath":"/A.sqlite",
                "subsurfacePath":"/Logs/diver.ssrf"},"language":"fr"}"#,
        )
        .unwrap();
        let s = Settings::load(&dir);
        assert_eq!(s.source.kind, "subsurface");
        assert_eq!(
            s.source.locations,
            locations(&[("macDive", "/A.sqlite"), ("subsurface", "/Logs/diver.ssrf")])
        );
        // Saved in today's form: one list of locations, one of divers (empty).
        Settings::update(&dir, |s| s.log_level = LogLevel::Detailed).unwrap();
        let file: serde_json::Value =
            serde_json::from_str(&std::fs::read_to_string(dir.join(FILE_NAME)).unwrap()).unwrap();
        assert_eq!(file["version"], 4);
        assert_eq!(
            file["source"],
            serde_json::json!({"kind": "subsurface",
                "locations": {"macDive": "/A.sqlite", "subsurface": "/Logs/diver.ssrf"},
                "divers": {}})
        );
        assert_eq!(Settings::load(&dir).source, s.source);
        std::fs::remove_dir_all(dir).unwrap();
    }

    fn locations(list: &[(&str, &str)]) -> BTreeMap<String, PathBuf> {
        list.iter()
            .map(|(id, p)| (id.to_string(), PathBuf::from(p)))
            .collect()
    }

    #[test]
    fn one_location_per_application() {
        let mut s: Settings = serde_json::from_str(
            r#"{"version":3,"source":{"kind":"subsurface","macDivePath":"/A.sqlite",
                "subsurfacePath":"/Logs/diver.ssrf"}}"#,
        )
        .unwrap();
        let (md, ss) = (&macdive::APP, &subsurface::APP);
        assert_eq!(s.source.location(md), Some(&PathBuf::from("/A.sqlite")));
        assert_eq!(
            s.source.location(ss),
            Some(&PathBuf::from("/Logs/diver.ssrf"))
        );
        s.source.set_location(ss, None);
        assert_eq!(s.source.location(ss), None);
        assert_eq!(s.source.location(md), Some(&PathBuf::from("/A.sqlite")));
        // The application in use on each system.
        assert_eq!(s.source.app(Os::MacOs), ss);
        assert_eq!(s.source.app(Os::Windows), ss);
        s.source.kind = "macDive".into();
        assert_eq!(s.source.app(Os::MacOs), md);
        assert_eq!(s.source.app(Os::Windows), ss, "no MacDive on Windows");
        assert_eq!(
            s.source.location(md),
            Some(&PathBuf::from("/A.sqlite")),
            "the MacDive location stays"
        );
        assert_eq!(
            Source::default().app(Os::current()).id,
            if cfg!(windows) {
                "subsurface"
            } else {
                "macDive"
            }
        );
        // A kind this version does not know keeps the locations.
        let s: Settings =
            serde_json::from_str(r#"{"source":{"kind":"noSuchApp","macDivePath":"/A.sqlite"}}"#)
                .unwrap();
        assert_eq!(s.source.app(Os::MacOs), md);
        assert_eq!(s.source.app(Os::Windows), ss);
        assert_eq!(s.source.location(md), Some(&PathBuf::from("/A.sqlite")));
    }

    #[test]
    fn each_location_reads_on_its_own() {
        // Standard (null), a newer version's application, a value that is
        // not a path: the other locations stay.
        let s: Settings = serde_json::from_str(
            r#"{"version":5,"source":{"kind":"noSuchApp","locations":{"macDive":null,
                "subsurface":"/Logs/diver.xml","noSuchApp":"/Logs/blue.db","oops":3}}}"#,
        )
        .unwrap();
        assert_eq!(
            s.source.locations,
            locations(&[
                ("noSuchApp", "/Logs/blue.db"),
                ("subsurface", "/Logs/diver.xml")
            ])
        );
        assert_eq!(s.source.kind, "noSuchApp", "kept for the newer version");
        // Kept through a save.
        let dir = dir("each-location");
        Settings::update(&dir, |t| *t = s.clone()).unwrap();
        assert_eq!(Settings::load(&dir).source, s.source);
        std::fs::remove_dir_all(dir).unwrap();
        // Locations not a list: none, the application stays.
        let s: Settings =
            serde_json::from_str(r#"{"source":{"kind":"subsurface","locations":"/x"}}"#).unwrap();
        assert_eq!(s.source.kind, "subsurface");
        assert!(s.source.locations.is_empty());
        // When both are there, the list wins over a field of versions 1 to 3.
        let s: Settings = serde_json::from_str(
            r#"{"source":{"kind":"macDive","macDivePath":"/Old.sqlite",
                "locations":{"macDive":"/New.sqlite"}}}"#,
        )
        .unwrap();
        assert_eq!(s.source.locations, locations(&[("macDive", "/New.sqlite")]));
        for (_, id) in OLD_LOCATIONS {
            assert!(apps::by_id(id).is_some(), "{id}");
        }
    }

    #[test]
    fn a_version_4_file_without_divers_reads_with_none() {
        let s: Settings = serde_json::from_str(
            r#"{"version":4,"source":{"kind":"subsurface","locations":{"subsurface":"/x.xml"}}}"#,
        )
        .unwrap();
        assert!(s.source.divers.is_empty());
        assert_eq!(s.source.diver(&subsurface::APP), None);
    }

    #[test]
    fn one_diver_per_application_is_kept_and_exported() {
        let mut s = Settings::default();
        s.source.set_diver(&subsurface::APP, Some(" Ada ".into()));
        s.source.set_diver(&macdive::APP, Some("Max".into()));
        assert_eq!(s.source.diver(&subsurface::APP), Some("Ada"), "trimmed");
        assert_eq!(s.source.diver(&macdive::APP), Some("Max"));
        // A newer version's application keeps its diver.
        s.source.divers.insert("noSuchApp".into(), "Zoe".into());
        let read = Settings::from_export(&s.to_export()).unwrap();
        assert_eq!(read.source.divers, s.source.divers);
        let dir = dir("divers");
        Settings::update(&dir, |t| *t = s.clone()).unwrap();
        assert_eq!(Settings::load(&dir).source, s.source);
        std::fs::remove_dir_all(dir).unwrap();
        // No choice, or a blank name, removes the entry.
        s.source.set_diver(&subsurface::APP, None);
        s.source.set_diver(&macdive::APP, Some("  ".into()));
        assert_eq!(s.source.diver(&subsurface::APP), None);
        assert_eq!(s.source.diver(&macdive::APP), None);
        assert_eq!(s.source.divers.len(), 1, "only noSuchApp's is left");
        // Hand-edited blank: no choice.
        s.source.divers.insert("subsurface".into(), "   ".into());
        assert_eq!(s.source.diver(&subsurface::APP), None);
    }

    #[test]
    fn a_diver_that_is_not_text_is_ignored_without_losing_the_others() {
        let s: Settings = serde_json::from_str(
            r#"{"source":{"kind":"subsurface","divers":{"macDive":3,"subsurface":"Ada",
                "blueDive":null,"other":"Max"}}}"#,
        )
        .unwrap();
        assert_eq!(
            s.source.divers,
            BTreeMap::from([
                ("other".to_string(), "Max".to_string()),
                ("subsurface".to_string(), "Ada".to_string())
            ])
        );
        let s: Settings =
            serde_json::from_str(r#"{"source":{"kind":"subsurface","divers":"Ada"}}"#).unwrap();
        assert!(s.source.divers.is_empty());
        assert_eq!(s.source.kind, "subsurface");
    }

    #[test]
    fn patch_changes_one_location() {
        let mut s: Settings = serde_json::from_str(
            r#"{"source":{"kind":"subsurface","locations":{"macDive":"/A.sqlite","subsurface":"/x.xml"}}}"#,
        )
        .unwrap();
        // As the Settings screen sends it: "Standard location" for MacDive.
        s.patch(&serde_json::json!({"source": {"kind": "subsurface",
            "locations": {"macDive": null, "subsurface": "/y.xml"}}}));
        assert_eq!(s.source.locations, locations(&[("subsurface", "/y.xml")]));
        s.patch(&serde_json::json!({"source": {"kind": "subsurface", "locations": {}}}));
        assert!(s.source.locations.is_empty());
        // The diver goes the same way, trimmed when read.
        s.patch(&serde_json::json!({"source": {"kind": "subsurface",
            "locations": {}, "divers": {"macDive": " Ada "}}}));
        assert_eq!(s.source.diver(&macdive::APP), Some("Ada"));
    }

    #[test]
    fn beta_updates_are_off_by_default() {
        assert!(!Settings::default().beta_updates);
        let s: Settings = serde_json::from_str(r#"{"version":4,"checkUpdates":false}"#).unwrap();
        assert!(!s.beta_updates);
    }

    #[test]
    fn reads_the_beta_box() {
        let s: Settings =
            serde_json::from_str(r#"{"version":4,"betaUpdates":true,"language":"fr"}"#).unwrap();
        assert!(s.beta_updates);
        // A value of the wrong type: default, the rest of the file is read.
        let s: Settings =
            serde_json::from_str(r#"{"version":4,"betaUpdates":"yes","language":"fr"}"#).unwrap();
        assert!(!s.beta_updates);
        assert_eq!(s.language, Language::Fr);
        // Exported and imported again.
        let on = Settings {
            beta_updates: true,
            ..Settings::default()
        };
        assert!(on.to_export().contains("\"betaUpdates\": true"));
        assert!(Settings::from_export(&on.to_export()).unwrap().beta_updates);
    }

    #[test]
    fn appearance_is_automatic_by_default() {
        assert_eq!(Settings::default().appearance, Appearance::System);
        // A file from an earlier version, without it.
        let s: Settings = serde_json::from_str(r#"{"version":4,"language":"fr"}"#).unwrap();
        assert_eq!(s.appearance, Appearance::System);
    }

    #[test]
    fn reads_the_appearance() {
        let s: Settings = serde_json::from_str(r#"{"version":4,"appearance":"light"}"#).unwrap();
        assert_eq!(s.appearance, Appearance::Light);
        let s: Settings = serde_json::from_str(r#"{"version":4,"appearance":"dark"}"#).unwrap();
        assert_eq!(s.appearance, Appearance::Dark);
        // A value from a newer version: automatic, the rest of the file is read.
        let s: Settings =
            serde_json::from_str(r#"{"version":4,"appearance":"sepia","language":"fr"}"#).unwrap();
        assert_eq!(s.appearance, Appearance::System);
        assert_eq!(s.language, Language::Fr);
    }

    #[test]
    fn appearance_is_patched_and_exported() {
        let mut s = Settings::default();
        s.patch(&serde_json::json!({"appearance": "dark"}));
        assert_eq!(s.appearance, Appearance::Dark);
        assert!(s.to_export().contains("\"appearance\": \"dark\""));
        assert_eq!(
            Settings::from_export(&s.to_export()).unwrap().appearance,
            Appearance::Dark
        );
    }

    #[test]
    fn unknown_values_fall_back_field_by_field() {
        let s: Settings = serde_json::from_str(
            r#"{"version":9,"language":"tlh","units":{"depth":"fathoms","temp":"f"},
                "checkUpdates":false,"logLevel":42,"futureSetting":{"a":1},
                "collections":{"parent":"oops","group":"Plongées"}}"#,
        )
        .unwrap();
        assert_eq!(s.language, Language::System);
        assert_eq!(s.units.depth, DepthChoice::Source);
        assert_eq!(s.units.temp, TempChoice::Fahrenheit);
        assert!(!s.check_updates);
        assert_eq!(s.log_level, LogLevel::Normal);
        assert_eq!(s.collections.parent, Vec::<String>::new());
        assert_eq!(s.collections.group, "Plongées");
    }

    #[test]
    fn units_follow_the_dive_application_unless_forced() {
        let canadian = Units {
            depth: DepthUnit::Feet,
            temp: TempUnit::Celsius,
        };
        assert_eq!(UnitChoices::default().resolve(canadian), canadian);
        let forced = UnitChoices {
            depth: DepthChoice::Metres,
            temp: TempChoice::Fahrenheit,
        };
        assert_eq!(
            forced.resolve(canadian),
            Units {
                depth: DepthUnit::Metres,
                temp: TempUnit::Fahrenheit,
            }
        );
        let depth_only = UnitChoices {
            depth: DepthChoice::Metres,
            temp: TempChoice::Source,
        };
        assert_eq!(depth_only.resolve(canadian).temp, TempUnit::Celsius);
    }

    #[test]
    fn patch_changes_only_what_it_names() {
        let mut s = Settings {
            check_updates: false,
            ..Settings::default()
        };
        s.patch(&serde_json::json!({
            "units": {"depth": "ft", "temp": "source"},
            "collections": {"parent": ["Trips"], "group": ""},
            "legacyImported": true,
            "version": 99,
            "nonsense": 1,
        }));
        assert_eq!(s.units.depth, DepthChoice::Feet);
        assert_eq!(s.collections.parent, ["Trips"]);
        assert_eq!(s.collections.group_name(), None);
        assert!(!s.check_updates, "untouched");
        assert!(!s.legacy_imported, "never patched");
        assert_eq!(s.version, CURRENT_VERSION);
        // A value that does not read is ignored, not a reset.
        s.patch(&serde_json::json!({"language": "klingon"}));
        assert_eq!(s.language, Language::System);
        s.patch(&serde_json::json!(["not", "an", "object"]));
        assert_eq!(s.units.depth, DepthChoice::Feet);
    }

    #[test]
    fn update_writes_only_on_change() {
        let dir = dir("nochange");
        Settings::update(&dir, |_| {}).unwrap();
        assert!(!dir.join(FILE_NAME).exists());
        Settings::update(&dir, |s| s.check_updates = false).unwrap();
        assert!(!Settings::load(&dir).check_updates);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn group_name_is_trimmed() {
        let mut place = CollectionsPlace::default();
        assert_eq!(place.group_name().as_deref(), Some("Dive Lens"));
        place.group = "  Plongées 2026 ".into();
        assert_eq!(place.group_name().as_deref(), Some("Plongées 2026"));
        place.group = "   ".into();
        assert_eq!(place.group_name(), None);
    }

    fn chosen() -> Settings {
        Settings {
            source: Source {
                kind: "subsurface".into(),
                locations: locations(&[
                    ("macDive", "/Dives/MacDive.sqlite"),
                    ("subsurface", "/Dives/diver.ssrf"),
                ]),
                divers: BTreeMap::new(),
            },
            units: UnitChoices {
                depth: DepthChoice::Feet,
                temp: TempChoice::Celsius,
            },
            language: Language::Fr,
            collections: CollectionsPlace {
                parent: vec!["Trips".into(), "2026".into()],
                group: "Plongées".into(),
            },
            log_level: LogLevel::Detailed,
            dive_sort: Some(DiveSort::Depth),
            legacy_imported: true,
            ..Settings::default()
        }
    }

    #[test]
    fn export_round_trips_without_machine_state() {
        let dir = dir("export");
        std::fs::create_dir_all(&dir).unwrap();
        let file = dir.join("Dive Lens settings.json");
        let settings = chosen();
        settings.export(&file).unwrap();
        let text = std::fs::read_to_string(&file).unwrap();
        assert!(text.contains("\"version\""), "readable, versioned: {text}");
        assert!(!text.contains("legacyImported"), "{text}");
        let read = Settings::read_export(&file).unwrap();
        assert_eq!(
            read,
            Settings {
                legacy_imported: false,
                ..settings.clone()
            }
        );
        // Imported, the settings are the file's, and the previous plugin's
        // settings are never taken over afterwards.
        let mut current = Settings::default();
        current.replace_with(read);
        assert_eq!(current, settings);
        current.take_over(
            &legacy(Some("/Other.sqlite"), Some("asc")),
            Path::new(HOME),
            Path::new(STANDARD),
        );
        assert_eq!(current, settings);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn imports_older_and_newer_files() {
        // Version 2: MacDive was the only application, its location `path`.
        let s = Settings::from_export(
            r#"{"version":2,"source":{"kind":"macDive","path":"/Dives/MacDive.sqlite"},
                "units":{"depth":"ft","temp":"source"},"legacyImported":true}"#,
        )
        .unwrap();
        assert_eq!(s.version, CURRENT_VERSION);
        assert_eq!(
            s.source.location(&macdive::APP).map(PathBuf::as_path),
            Some(Path::new("/Dives/MacDive.sqlite"))
        );
        assert_eq!(s.units.depth, DepthChoice::Feet);
        assert_eq!(s.collections, CollectionsPlace::default());
        assert!(!s.legacy_imported, "machine state is never imported");
        assert!(s.check_updates, "updates are looked for unless turned off");
        // A newer version: unknown settings are ignored, the rest is kept.
        let s = Settings::from_export(
            r#"{"version":7,"language":"fr","trips":{"on":true},"logLevel":"verbose"}"#,
        )
        .unwrap();
        assert_eq!(s.language, Language::Fr);
        assert_eq!(s.log_level, LogLevel::Normal);
        // A byte-order mark (file saved by a Windows editor) is fine.
        assert!(Settings::from_export("\u{feff}{\"version\":3}").is_ok());
    }

    /// A file exported by the version before one list of locations (version
    /// 3, written by that version's export), imported now.
    #[test]
    fn imports_a_version_3_export() {
        let text = include_str!("../../tests/fixtures/fictional-settings-export-v3.json");
        assert!(text.contains("\"macDivePath\""), "today's format: {text}");
        let s = Settings::from_export(text).unwrap();
        assert_eq!(
            s,
            Settings {
                legacy_imported: false,
                ..chosen()
            }
        );
        // Exported again: today's form, which reads back the same.
        let again = s.to_export();
        assert!(!again.contains("macDivePath"), "{again}");
        assert_eq!(Settings::from_export(&again).unwrap(), s);
        // On Windows, the MacDive location of a Mac's file stays saved.
        let mut on_mac = s.clone();
        on_mac.source.kind = "macDive".into();
        assert_eq!(on_mac.source.app(Os::Windows), &subsurface::APP);
        assert_eq!(
            on_mac.source.location(&macdive::APP),
            Some(&PathBuf::from("/Dives/MacDive.sqlite"))
        );
    }

    /// Written by a version whose Settings had "Copy depth to GPS altitude":
    /// that setting is now an option of each run (spec F2, F7).
    #[test]
    fn a_settings_file_with_the_altitude_setting_still_loads() {
        let dir = dir("altitude");
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(
            dir.join(FILE_NAME),
            r#"{"version":4,"source":{"kind":"subsurface","locations":{"subsurface":"/Dives/diver.ssrf"}},
                "language":"fr","depthToAltitude":true,"logLevel":"detailed","checkUpdates":false}"#,
        )
        .unwrap();
        let s = Settings::load(&dir);
        assert_eq!(s.version, 4, "the format keeps its version");
        assert_eq!(s.source.kind, "subsurface");
        assert_eq!(
            s.source.location(&subsurface::APP),
            Some(&PathBuf::from("/Dives/diver.ssrf"))
        );
        assert_eq!(s.language, Language::Fr);
        assert_eq!(s.log_level, LogLevel::Detailed);
        assert!(!s.check_updates);
        // Saved again: the setting is no longer written, the rest stays.
        Settings::update(&dir, |s| s.language = Language::En).unwrap();
        let text = std::fs::read_to_string(dir.join(FILE_NAME)).unwrap();
        assert!(!text.contains("depthToAltitude"), "{text}");
        let file: serde_json::Value = serde_json::from_str(&text).unwrap();
        assert_eq!(file["version"], 4);
        assert_eq!(file["logLevel"], "detailed");
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn an_export_with_the_altitude_setting_still_imports() {
        let s = Settings::from_export(
            r#"{"version":4,"language":"fr","depthToAltitude":true,"units":{"depth":"ft","temp":"c"},
                "collections":{"parent":["Trips"],"group":"Plongées"},"diveSort":"oldest"}"#,
        )
        .unwrap();
        assert_eq!(s.version, 4, "the format keeps its version");
        assert_eq!(s.language, Language::Fr);
        assert_eq!(s.units.depth, DepthChoice::Feet);
        assert_eq!(s.units.temp, TempChoice::Celsius);
        assert_eq!(s.collections.parent, ["Trips"]);
        assert_eq!(s.collections.group, "Plongées");
        assert_eq!(s.dive_sort, Some(DiveSort::Oldest));
        // Exported again: without the setting, and read back the same.
        let again = s.to_export();
        assert!(!again.contains("depthToAltitude"), "{again}");
        assert_eq!(Settings::from_export(&again).unwrap(), s);
    }

    #[test]
    fn refuses_what_is_not_settings() {
        for text in [
            "",
            "not json",
            "[1, 2]",
            r#"{"name":"divelens-app"}"#,
            r#"{"version":"3"}"#,
        ] {
            assert_eq!(
                Settings::from_export(text),
                Err(ImportError::NotSettings),
                "{text}"
            );
        }
        let gone = dir("gone").join("settings.json");
        assert!(matches!(
            Settings::read_export(&gone),
            Err(ImportError::Unreadable(_))
        ));
    }

    const HOME: &str = "/Users/diver";
    const STANDARD: &str = "/Users/diver/Library/Application Support/MacDive/MacDive.sqlite";

    fn legacy(path: Option<&str>, order: Option<&str>) -> Legacy {
        Legacy {
            mac_dive_path: path.map(Into::into),
            display_log_order: order.map(Into::into),
        }
    }

    #[test]
    fn takes_over_the_previous_plugin_once() {
        let home = dir("legacy-home");
        std::fs::create_dir_all(home.join("Dropbox")).unwrap();
        std::fs::write(home.join("Dropbox/MacDive.sqlite"), b"").unwrap();
        let mut s = Settings::default();
        s.take_over(
            &legacy(Some("~/Dropbox/MacDive.sqlite"), Some("asc")),
            &home,
            Path::new(STANDARD),
        );
        assert_eq!(
            s.source.location(&macdive::APP).map(PathBuf::as_path),
            Some(home.join("Dropbox/MacDive.sqlite").as_path())
        );
        assert_eq!(s.dive_sort, Some(DiveSort::Oldest));
        assert!(s.legacy_imported);
        // Done once: later values are ignored.
        s.source.set_location(&macdive::APP, None);
        s.take_over(
            &legacy(Some("/Other.sqlite"), Some("desc")),
            Path::new(HOME),
            Path::new(STANDARD),
        );
        assert_eq!(s.source.location(&macdive::APP), None);
        assert_eq!(s.dive_sort, Some(DiveSort::Oldest));
        std::fs::remove_dir_all(home).unwrap();
    }

    #[test]
    fn take_over_never_replaces_app_choices() {
        let mut s = Settings {
            source: Source {
                kind: "macDive".into(),
                locations: locations(&[("macDive", "/Chosen.sqlite")]),
                divers: BTreeMap::new(),
            },
            dive_sort: Some(DiveSort::Depth),
            ..Settings::default()
        };
        s.take_over(
            &legacy(Some("/Old.sqlite"), Some("asc")),
            Path::new(HOME),
            Path::new(STANDARD),
        );
        assert_eq!(
            s.source.location(&macdive::APP).map(PathBuf::as_path),
            Some(Path::new("/Chosen.sqlite"))
        );
        assert_eq!(s.dive_sort, Some(DiveSort::Depth));
    }

    #[test]
    fn take_over_ignores_standard_and_empty_values() {
        for (path, order) in [
            (
                Some("~/Library/Application Support/MacDive/MacDive.sqlite"),
                Some("desc"),
            ),
            (Some(STANDARD), Some("sideways")),
            (Some("  "), None),
            (Some("/Gone/MacDive.sqlite"), None),
            (None, None),
        ] {
            let mut s = Settings::default();
            s.take_over(&legacy(path, order), Path::new(HOME), Path::new(STANDARD));
            assert_eq!(s.source.location(&macdive::APP), None, "{path:?}");
            assert!(s.legacy_imported);
        }
        let mut s = Settings::default();
        s.take_over(
            &legacy(None, Some("desc")),
            Path::new(HOME),
            Path::new(STANDARD),
        );
        assert_eq!(s.dive_sort, Some(DiveSort::Recent));
    }
}
