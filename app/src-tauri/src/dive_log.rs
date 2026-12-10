//! Which dive log the app works on: the one configured in Settings, one at a
//! time (spec F2). Every action names the log its screen shows and is
//! refused when that is no longer the configured one; the log cannot change
//! while a write to Lightroom is under way.
//!
//! A log is identified by its application, its location and the diver chosen
//! for it, never by its content or modification time: MacDive saves its
//! database often, and a finer check would refuse actions on the very log the
//! screen shows. The diver is part of it because the screen shows one diver's
//! dives: choosing another is changing log.

use std::path::{Path, PathBuf};
use std::sync::Mutex;

use divelens_core::apps::{self, DiveApp, Kept, Opened, Os, Places};
use divelens_core::profile::Sample;
use divelens_core::{Capabilities, Dive, Error, Site};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::divers::{self, Diver};
use crate::files::config_dir;
use crate::settings::{ChangeError, Settings, UiUnits, change_settings, source_units};

/// The dive log some settings point at.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceInfo {
    /// The application in use, written as its id.
    #[serde(rename = "kind", with = "apps::id")]
    pub app: &'static DiveApp,
    pub path: PathBuf,
    pub is_default_path: bool,
    /// The diver chosen for this application, `None` when no choice was
    /// made. Not who is in service: the log may not hold them
    /// (`DiveLog::diver`).
    pub diver: Option<String>,
}

impl SourceInfo {
    /// The log `settings` point at on `os`: the application in use there and
    /// its location (`standard` gives an application's standard one).
    pub fn of(
        settings: &Settings,
        os: Os,
        standard: impl FnOnce(&'static DiveApp) -> PathBuf,
    ) -> Self {
        let app = settings.source.app(os);
        let diver = settings.source.diver(app).map(str::to_string);
        match settings.source.location(app) {
            Some(path) => SourceInfo {
                app,
                path: path.clone(),
                is_default_path: false,
                diver,
            },
            None => SourceInfo {
                app,
                path: standard(app),
                is_default_path: true,
                diver,
            },
        }
    }

    pub fn id(&self) -> LogId {
        LogId {
            app: self.app,
            path: self.path.clone(),
            diver: self.diver.clone(),
        }
    }
}

/// The dive log configured in the settings folder `dir`, as every action
/// checks it on `os`. Only the settings are read, never the log itself.
pub fn configured(
    dir: &Path,
    os: Os,
    standard: impl FnOnce(&'static DiveApp) -> PathBuf,
) -> SourceInfo {
    SourceInfo::of(&Settings::load(dir), os, standard)
}

/// A dive log by application, location and diver chosen, as a screen names
/// the log it shows.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogId {
    /// The application, written as its id.
    #[serde(rename = "kind", with = "apps::id")]
    pub app: &'static DiveApp,
    pub path: PathBuf,
    /// The diver chosen, as the screen knew it.
    #[serde(default)]
    pub diver: Option<String>,
}

/// The dive log a screen showed is no longer the configured one.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct LogChanged;

impl LogId {
    /// Refuses unless this is the configured log: same application, same
    /// location, same diver chosen.
    pub fn check(&self, configured: &SourceInfo) -> Result<(), LogChanged> {
        if self.app == configured.app
            && self.path == configured.path
            && self.diver == configured.diver
        {
            Ok(())
        } else {
            Err(LogChanged)
        }
    }
}

/// A change of dive log asked for while Lightroom is being written to.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WriteInProgress;

/// Applies `change` to `settings`, unless it switches the dive log (another
/// diver included) while a write is under way (`writing`): the settings then
/// stay exactly as they were (an import is refused whole, never half
/// applied). `log_of` tells which log some settings point at.
pub fn guarded_change(
    writing: bool,
    settings: &mut Settings,
    change: impl FnOnce(&mut Settings),
    log_of: impl Fn(&Settings) -> LogId,
) -> Result<(), WriteInProgress> {
    let before = settings.clone();
    change(settings);
    if writing && log_of(&before) != log_of(settings) {
        *settings = before;
        return Err(WriteInProgress);
    }
    Ok(())
}

/// Writes to Lightroom under way. Starting a write and changing the dive log
/// exclude each other, so a write always works on the log its screen showed.
pub struct Writes {
    count: Mutex<usize>,
    /// Told when the first write starts (`true`) and the last one ends.
    notify: Box<dyn Fn(bool) + Send + Sync>,
}

/// A write in progress; it ends when dropped, whatever happened.
pub struct Writing<'a>(&'a Writes);

impl Writes {
    pub fn new(notify: impl Fn(bool) + Send + Sync + 'static) -> Self {
        Self {
            count: Mutex::new(0),
            notify: Box::new(notify),
        }
    }

    /// Starts a write on `named`, unless it is no longer the configured log.
    /// `configured` is read once no change of log can happen any more, and
    /// returned: the write works on that one.
    pub fn begin(
        &self,
        named: &LogId,
        configured: impl FnOnce() -> SourceInfo,
    ) -> Result<(Writing<'_>, SourceInfo), LogChanged> {
        let mut count = self.count.lock().unwrap_or_else(|e| e.into_inner());
        let info = configured();
        named.check(&info)?;
        *count += 1;
        if *count == 1 {
            (self.notify)(true);
        }
        Ok((Writing(self), info))
    }

    pub fn in_progress(&self) -> bool {
        *self.count.lock().unwrap_or_else(|e| e.into_inner()) > 0
    }

    /// Runs a settings change knowing whether a write is under way; no write
    /// starts until it is done.
    pub fn exclusive<T>(&self, change: impl FnOnce(bool) -> T) -> T {
        let count = self.count.lock().unwrap_or_else(|e| e.into_inner());
        change(*count > 0)
    }
}

impl Drop for Writing<'_> {
    fn drop(&mut self) {
        let mut count = self.0.count.lock().unwrap_or_else(|e| e.into_inner());
        *count = count.saturating_sub(1);
        if *count == 0 {
            (self.0.notify)(false);
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct DiveLog {
    source: SourceInfo,
    /// How the log is stored, as its reader tells: what Settings says once
    /// it is read (a key of the application's texts).
    format: &'static str,
    capabilities: Capabilities,
    /// The dives of the diver in service (see `divers::show`).
    dives: Vec<Dive>,
    /// Divers of the log who have dives, sorted by name.
    divers: Vec<Diver>,
    /// The diver in service, who may differ from the one chosen
    /// (`source.diver`).
    diver: Option<String>,
    /// Several divers and none in service: one must be chosen.
    choose_diver: bool,
    /// Every dive of the log, whoever dived it.
    total_dives: usize,
    /// Dives of the log its reader leaves out (BlueDive: no time zone).
    left_out: usize,
    /// Every named site of the log (the journey's other site).
    sites: Vec<Site>,
    /// Units of the dive application's preferences (the settings may force
    /// others).
    source_units: UiUnits,
}

/// Error sent to the UI: the reader error plus the source it concerns.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct LoadError {
    source: SourceInfo,
    error: Error,
}

/// Login name, which names Subsurface's standard file.
pub(crate) fn login_name() -> String {
    ["LOGNAME", "USER", "USERNAME"]
        .iter()
        .find_map(|v| std::env::var(v).ok().filter(|n| !n.is_empty()))
        .unwrap_or_else(|| "username".into())
}

/// Standard location of an application's log on this computer.
pub(crate) fn standard_path(app: &AppHandle, dive_app: &DiveApp) -> PathBuf {
    let home = app.path().home_dir().ok();
    // ~/Library/Application Support on macOS, %APPDATA% on Windows.
    let data = app.path().data_dir().ok();
    let user = login_name();
    let places = Places {
        os: Os::current(),
        home: home.as_deref(),
        data: data.as_deref(),
        user: &user,
    };
    (dive_app.standard_location)(&places).unwrap_or_default()
}

/// The configured dive log, as every action checks it.
pub(crate) fn source_info(app: &AppHandle) -> SourceInfo {
    configured(&config_dir(app), Os::current(), |dive_app| {
        standard_path(app, dive_app)
    })
}

/// The dive log `settings` point at: the application in use on this
/// computer and its location.
pub(crate) fn source_info_of(app: &AppHandle, settings: &Settings) -> SourceInfo {
    SourceInfo::of(settings, Os::current(), |dive_app| {
        standard_path(app, dive_app)
    })
}

/// Opens the dive log `info` names with its application's reader. A log
/// its reader reads whole is kept between requests while it does not change
/// on disk (the last one only).
pub(crate) fn open(app: &AppHandle, info: &SourceInfo) -> Result<Opened, Error> {
    (info.app.open)(&info.path, &app.state::<Kept>())
}

/// Loads the dives of the configured dive log that are shown: those of the
/// diver in service (off the UI thread: a dive log stored in iCloud may take
/// a while to download).
#[tauri::command]
pub(crate) async fn load_dives(app: AppHandle) -> Result<DiveLog, LoadError> {
    tauri::async_runtime::spawn_blocking(move || {
        let source = source_info(&app);
        let result = open(&app, &source).and_then(|o| {
            let log = &o.log;
            let shown = divers::show(log.dives()?, source.diver.as_deref());
            Ok((
                o.format,
                log.capabilities(),
                shown,
                log.sites()?,
                log.left_out()?,
            ))
        });
        if matches!(result, Err(Error::AccessDenied(_))) {
            // The preferences are another place the system may refuse, and
            // macOS lists each refused place in System Settings only once it
            // is tried: read them too, ignoring the result, so that the diver
            // finds both lines (database and settings) after this attempt.
            let _ = source_units(&app, &source);
        }
        match &result {
            Ok((_, _, shown, sites, left_out)) => log::info!(
                "dive log {}: {} dives, {} sites, {left_out} left out",
                source.path.display(),
                shown.dives.len(),
                sites.len()
            ),
            Err(e) => log::warn!("dive log {} not read: {e:?}", source.path.display()),
        }
        match result {
            Ok((format, capabilities, shown, sites, left_out)) => Ok(DiveLog {
                source_units: source_units(&app, &source).into(),
                source,
                format,
                capabilities,
                dives: shown.dives,
                divers: shown.divers,
                diver: shown.diver,
                choose_diver: shown.choose,
                total_dives: shown.total,
                left_out,
                sites,
            }),
            Err(error) => Err(LoadError { source, error }),
        }
    })
    .await
    .expect("dive loading task failed")
}

/// Why a dive profile was not read.
#[derive(Debug, Serialize)]
#[serde(tag = "error", rename_all = "camelCase")]
pub(crate) enum ProfileError {
    /// The screen shows another dive log than the configured one.
    LogChanged,
    Source {
        detail: Error,
    },
}

impl From<LogChanged> for ProfileError {
    fn from(_: LogChanged) -> Self {
        Self::LogChanged
    }
}

/// Profile of one dive of `log`, the dive log the screen shows; empty when
/// the dive has none.
#[tauri::command]
pub(crate) async fn dive_profile(
    app: AppHandle,
    log: LogId,
    id: String,
) -> Result<Vec<Sample>, ProfileError> {
    tauri::async_runtime::spawn_blocking(move || {
        let info = source_info(&app);
        log.check(&info)?;
        open(&app, &info)
            .and_then(|o| o.log.profile(&id))
            .map_err(|detail| ProfileError::Source { detail })
    })
    .await
    .expect("profile task failed")
}

/// Points DiveLens at another dive-log file, chosen by the user.
#[tauri::command]
pub(crate) fn set_source_path(
    app: AppHandle,
    path: Option<PathBuf>,
) -> Result<Settings, ChangeError> {
    change_settings(&app, |s| {
        let dive_app = s.source.app(Os::current());
        s.source.set_location(dive_app, path);
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings::DepthChoice;
    use divelens_core::{macdive, subsurface};
    use std::path::Path;
    use std::sync::Arc;
    use std::time::{Duration, SystemTime};

    /// The system the tests run as: both applications are available.
    const OS: Os = Os::MacOs;

    fn standard(app: &DiveApp) -> PathBuf {
        match app.id {
            "macDive" => "/Users/diver/Library/MacDive/MacDive.sqlite".into(),
            _ => "/Users/diver/Subsurface/diver.xml".into(),
        }
    }

    fn log_of(s: &Settings) -> LogId {
        SourceInfo::of(s, OS, standard).id()
    }

    fn temp_dir(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("divelens-divelog-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn on(app: &DiveApp, path: &Path) -> Settings {
        let mut s = Settings::default();
        s.source.kind = app.id.into();
        s.source.set_location(app, Some(path.to_path_buf()));
        s
    }

    #[test]
    fn standard_location_when_none_is_chosen() {
        let mut s = Settings::default();
        s.source.kind = "subsurface".into();
        let info = SourceInfo::of(&s, OS, standard);
        assert_eq!(info.app, &subsurface::APP);
        assert_eq!(info.path, standard(&subsurface::APP));
        assert!(info.is_default_path);
        // The standard file chosen by hand is the same log.
        s.source
            .set_location(&subsurface::APP, Some(standard(&subsurface::APP)));
        assert!(info.id().check(&SourceInfo::of(&s, OS, standard)).is_ok());
    }

    /// As the screens receive the log shown, and name it back in every
    /// action: the application by its id.
    #[test]
    fn screens_name_the_application_by_its_id() {
        let info = SourceInfo::of(&on(&subsurface::APP, Path::new("/x.xml")), OS, standard);
        assert_eq!(
            serde_json::to_value(&info).unwrap(),
            serde_json::json!({"kind": "subsurface", "path": "/x.xml", "isDefaultPath": false,
                "diver": null})
        );
        let named: LogId =
            serde_json::from_value(serde_json::json!({"kind": "macDive", "path": "/x"})).unwrap();
        assert_eq!(
            named,
            LogId {
                app: &macdive::APP,
                path: "/x".into(),
                diver: None
            }
        );
        assert_eq!(
            serde_json::to_value(&named).unwrap(),
            serde_json::json!({"kind": "macDive", "path": "/x", "diver": null})
        );
        // The diver chosen is named too.
        let ada: LogId = serde_json::from_value(
            serde_json::json!({"kind": "macDive", "path": "/x", "diver": "Ada"}),
        )
        .unwrap();
        assert_eq!(ada.diver.as_deref(), Some("Ada"));
        let unknown = serde_json::json!({"kind": "noSuchApp", "path": "/x"});
        assert!(serde_json::from_value::<LogId>(unknown).is_err());
    }

    fn with_diver(mut s: Settings, app: &DiveApp, name: &str) -> Settings {
        s.source.set_diver(app, Some(name.into()));
        s
    }

    #[test]
    fn another_diver_is_another_log() {
        let base = on(&subsurface::APP, Path::new("/Logs/a.xml"));
        let ada = with_diver(base.clone(), &subsurface::APP, "Ada");
        let max = with_diver(base.clone(), &subsurface::APP, "Max");
        let shown = SourceInfo::of(&ada, OS, standard).id();
        assert_eq!(shown.diver.as_deref(), Some("Ada"));
        assert!(shown.check(&SourceInfo::of(&ada, OS, standard)).is_ok());
        assert_eq!(
            shown.check(&SourceInfo::of(&max, OS, standard)),
            Err(LogChanged)
        );
        assert_eq!(
            shown.check(&SourceInfo::of(&base, OS, standard)),
            Err(LogChanged),
            "no choice is not Ada"
        );
        // A blank name is no choice.
        let blank = with_diver(base.clone(), &subsurface::APP, "   ");
        assert_eq!(SourceInfo::of(&blank, OS, standard).diver, None);
    }

    #[test]
    fn a_log_id_without_a_diver_reads_as_none() {
        let id: LogId =
            serde_json::from_value(serde_json::json!({"kind": "subsurface", "path": "/x.xml"}))
                .unwrap();
        assert_eq!(id.diver, None);
    }

    #[test]
    fn the_diver_cannot_change_during_a_write_but_another_applications_can() {
        let start = with_diver(
            on(&subsurface::APP, Path::new("/Logs/a.xml")),
            &subsurface::APP,
            "Ada",
        );
        let to_max = |s: &mut Settings| s.source.set_diver(&subsurface::APP, Some("Max".into()));
        let mut s = start.clone();
        assert_eq!(
            guarded_change(true, &mut s, to_max, log_of),
            Err(WriteInProgress)
        );
        assert_eq!(s, start, "nothing changed");
        // The same through an import, refused whole.
        let mut imported = with_diver(start.clone(), &subsurface::APP, "Max");
        imported.units.depth = DepthChoice::Feet;
        assert_eq!(
            guarded_change(true, &mut s, |s| s.replace_with(imported), log_of),
            Err(WriteInProgress)
        );
        assert_eq!(s, start, "units untouched too");
        // Another application's diver is not this log.
        let other = |s: &mut Settings| s.source.set_diver(&macdive::APP, Some("Max".into()));
        assert_eq!(guarded_change(true, &mut s, other, log_of), Ok(()));
        assert_eq!(s.source.diver(&macdive::APP), Some("Max"));
        // Without a write, the diver changes.
        assert_eq!(guarded_change(false, &mut s, to_max, log_of), Ok(()));
        assert_eq!(s.source.diver(&subsurface::APP), Some("Max"));
    }

    /// What the actions do: a read (profile, photo search) checks the log
    /// named against the configured one, a write starts through `begin`.
    fn accepted(writes: &Writes, shown: &LogId, settings_dir: &Path) -> bool {
        let read = shown.check(&configured(settings_dir, OS, standard)).is_ok();
        let write = writes
            .begin(shown, || configured(settings_dir, OS, standard))
            .is_ok();
        assert_eq!(read, write);
        read
    }

    #[test]
    fn the_log_shown_stays_accepted_when_its_file_is_saved_again() {
        let dir = temp_dir("same");
        let settings_dir = dir.join("settings");
        let file = dir.join("diver.xml");
        std::fs::write(&file, "<divelog/>").unwrap();
        Settings::update(&settings_dir, |s| {
            *s = on(&subsurface::APP, &file);
        })
        .unwrap();
        let writes = Writes::new(|_| {});
        let shown = configured(&settings_dir, OS, standard).id();
        assert!(accepted(&writes, &shown, &settings_dir));

        // The dive application saves the log again: new content, new
        // modification time. Only application, location and diver count.
        std::fs::write(&file, "<divelog><dives/></divelog>").unwrap();
        std::fs::File::options()
            .write(true)
            .open(&file)
            .unwrap()
            .set_modified(SystemTime::now() + Duration::from_secs(3600))
            .unwrap();
        assert!(accepted(&writes, &shown, &settings_dir));

        // Another file chosen in Settings: refused.
        Settings::update(&settings_dir, |s| {
            s.source
                .set_location(&subsurface::APP, Some(dir.join("other.xml")));
        })
        .unwrap();
        assert!(!accepted(&writes, &shown, &settings_dir));
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn another_log_or_application_is_refused() {
        let dir = temp_dir("other");
        let a = dir.join("a.xml");
        let b = dir.join("b.xml");
        let shown = SourceInfo::of(&on(&subsurface::APP, &a), OS, standard).id();
        let elsewhere = SourceInfo::of(&on(&subsurface::APP, &b), OS, standard);
        assert_eq!(shown.check(&elsewhere), Err(LogChanged));
        // Same location, other application (MacDive exists on macOS only).
        let mut other_app = on(&macdive::APP, &a);
        assert_eq!(
            shown.check(&SourceInfo::of(&other_app, Os::MacOs, standard)),
            Err(LogChanged)
        );
        // On Windows, the same settings read Subsurface's location.
        other_app
            .source
            .set_location(&subsurface::APP, Some(a.clone()));
        assert!(
            shown
                .check(&SourceInfo::of(&other_app, Os::Windows, standard))
                .is_ok()
        );
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn the_log_cannot_change_during_a_write() {
        let start = on(&subsurface::APP, Path::new("/Logs/a.xml"));
        let to_b = |s: &mut Settings| {
            s.source
                .set_location(&subsurface::APP, Some("/Logs/b.xml".into()))
        };
        let to_feet = |s: &mut Settings| s.units.depth = DepthChoice::Feet;

        let mut s = start.clone();
        assert_eq!(
            guarded_change(true, &mut s, to_b, log_of),
            Err(WriteInProgress)
        );
        assert_eq!(s, start, "nothing changed");
        // Other settings may change during a write.
        assert_eq!(guarded_change(true, &mut s, to_feet, log_of), Ok(()));
        assert_eq!(s.units.depth, DepthChoice::Feet);
        // Without a write, the log changes.
        assert_eq!(guarded_change(false, &mut s, to_b, log_of), Ok(()));
        assert_eq!(
            s.source.location(&subsurface::APP),
            Some(&PathBuf::from("/Logs/b.xml"))
        );
    }

    #[test]
    fn an_import_naming_another_log_is_refused_whole_during_a_write() {
        let start = on(&subsurface::APP, Path::new("/Logs/a.xml"));
        let mut imported = on(&subsurface::APP, Path::new("/Logs/b.xml"));
        imported.units.depth = DepthChoice::Feet;
        let mut s = start.clone();
        let file = imported.clone();
        assert_eq!(
            guarded_change(true, &mut s, |s| s.replace_with(file), log_of),
            Err(WriteInProgress)
        );
        assert_eq!(s, start, "units untouched too");
        // An import keeping the same log goes through.
        let mut same = start.clone();
        same.units.depth = DepthChoice::Feet;
        assert_eq!(
            guarded_change(true, &mut s, |s| s.replace_with(same), log_of),
            Ok(())
        );
        assert_eq!(s.units.depth, DepthChoice::Feet);
    }

    #[test]
    fn a_write_starts_on_the_configured_log_only_and_blocks_changes() {
        let told = Arc::new(Mutex::new(Vec::new()));
        let heard = told.clone();
        let writes = Writes::new(move |on| heard.lock().unwrap().push(on));
        let a = SourceInfo::of(&on(&subsurface::APP, Path::new("/a.xml")), OS, standard);
        let b = SourceInfo::of(&on(&subsurface::APP, Path::new("/b.xml")), OS, standard);

        assert!(writes.begin(&a.id(), || b.clone()).is_err(), "stale log");
        assert!(!writes.in_progress());

        let (first, info) = writes.begin(&a.id(), || a.clone()).unwrap();
        assert_eq!(info, a);
        let (second, _) = writes.begin(&a.id(), || a.clone()).unwrap();
        assert!(writes.in_progress());
        assert!(writes.exclusive(|writing| writing));
        drop(first);
        assert!(writes.exclusive(|writing| writing), "one write left");
        drop(second);
        assert!(!writes.exclusive(|writing| writing));
        assert_eq!(*told.lock().unwrap(), [true, false]);
    }
}
