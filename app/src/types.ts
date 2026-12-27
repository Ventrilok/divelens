// Mirrors the Rust common dive format (core/src/model.rs).

export interface Site {
  /** Stable id inside the dive log; null when the dive has no site. */
  id: string | null;
  name: string | null;
  location: string | null;
  country: string | null;
  lat: number | null;
  lon: number | null;
}

export interface Dive {
  id: string;
  number: number | null;
  /** Wall-clock time without time zone: "YYYY-MM-DDTHH:MM:SS". */
  start: string;
  end: string;
  durationS: number;
  maxDepthM: number | null;
  tempHighC: number | null;
  tempLowC: number | null;
  rating: number | null;
  site: Site;
  hasProfile: boolean;
  /** Marked invalid in the dive log (Subsurface): listed with a badge. */
  invalid: boolean;
  /** The diver's own notes, line breaks kept. */
  notes: string | null;
}

export interface Sample {
  time_s: number;
  depth_m: number;
  temp_c: number | null;
}

export interface Capabilities {
  temperature: boolean;
  rating: boolean;
  gps: boolean;
  profile: boolean;
}

/** A dive application, by its id ("macDive", "subsurface"…): see DiveApp. */
export type SourceKind = string;

/** A reader error as the screens tell it. */
export interface Problem {
  title: string;
  text: string;
}

/** What the screens say of a dive application, in one language (core/src/apps.rs, Texts). */
export interface AppTexts {
  /** What the log is called ("MacDive database"), the title of its location in Settings. */
  log: string;
  logHint: string;
  /** While the log is read. */
  reading: string;
  /** Once the log is read, by the format the reader reports (DiveLog.format); {dives} and {sites} for the counts. */
  read: Record<string, string>;
  /** File chooser: the kind of file shown. */
  fileType: string;
  /** Error screen: the button choosing the log elsewhere when it is a file or a folder, not either; null: "Choose…". */
  locate: string | null;
  /** By reader error kind: notFound, notADiveLog and database at least; any other kind reads as database. */
  problems: Record<string, Problem>;
}

/** A dive application available on this system, as the back end describes it (core/src/apps.rs). */
export interface DiveApp {
  id: SourceKind;
  /** Its name, as shown and written on photos. */
  name: string;
  /** The log is a file with one of these extensions (null: never a file), and/or a folder. */
  choose: { file: string[] | null; folder: boolean };
  texts: { en: AppTexts; fr: AppTexts; de: AppTexts };
}

export interface SourceInfo {
  kind: SourceKind;
  path: string;
  isDefaultPath: boolean;
  /** The diver chosen in the settings for this application (null: none), who may differ from the one in service (DiveLog.diver). */
  diver: string | null;
}

/** The dive log a screen shows, named by every action on it (application, location and diver chosen). */
export interface LogRef {
  kind: SourceKind;
  path: string;
  diver: string | null;
}

/** A diver of the log and how many dives are theirs. */
export interface Diver {
  name: string;
  dives: number;
}

export interface DiveLog {
  source: SourceInfo;
  /** How the log is stored, as its reader tells (a key of AppTexts.read). */
  format: string;
  capabilities: Capabilities;
  /** The dives shown: those of the diver in service and those without a diver; none while one must be chosen. */
  dives: Dive[];
  /** The divers of the log who have dives, sorted by name. */
  divers: Diver[];
  /** The diver in service, whom the screens name; null when the log has none or one must be chosen. */
  diver: string | null;
  /** The log holds several divers and none is chosen: one must be. */
  chooseDiver: boolean;
  /** Every dive of the log, whoever dived it. */
  totalDives: number;
  /** Dives of the log its reader leaves out (BlueDive: no time zone). */
  leftOut: number;
  /** Every named site of the log, including sites with no dive yet. */
  sites: Site[];
  /** Units in use: the dive application's unless forced in Settings (set by the app). */
  units: Units;
  /** Units of the dive application's preferences. */
  sourceUnits: Units;
}

export type ReaderError =
  | { kind: "notFound"; detail: string }
  | { kind: "notADiveLog"; detail: string }
  | { kind: "database"; detail: string }
  | { kind: "accessDenied"; detail: string }
  | { kind: "oldFormat"; detail: string }
  | { kind: "severalLogs"; detail: string }
  | { kind: "unknownDive"; detail: string }
  | { kind: "badProfile"; detail: string }
  | { kind: "decoder"; detail: string };

export interface LoadError {
  source: SourceInfo;
  error: ReaderError;
}

/** Why a dive profile was not read; logChanged: the screen shows another log than the configured one. */
export type ProfileError = { error: "logChanged" } | { error: "source"; detail: ReaderError };

export interface Units {
  depth: "m" | "ft";
  temp: "c" | "f";
}

/** State of the link with the Lightroom plugin (app/src-tauri/src/lightroom.rs). */
export interface LightroomStatus {
  connected: boolean;
  catalog: string | null;
  lightroomVersion: string | null;
  pluginVersion: string | null;
  /** Photos selected in Lightroom; 0 when nothing is selected. */
  selected: number;
  /** Photos in the whole catalog; null until Lightroom has answered. */
  catalogPhotos: number | null;
  /** Changes with each new selection; thumbnails carry it. */
  selectionVersion: number;
  /** Earliest and latest capture times, wall-clock "YYYY-MM-DDTHH:MM:SS". */
  selectionFrom: string | null;
  selectionTo: string | null;
  /** Same, per camera of the selection, in the order Lightroom first gave them. */
  selectionCameras: CameraRange[];
  /** The selection's range moved by each camera's remembered clock offset. */
  coverFrom: string | null;
  coverTo: string | null;
  /** Lightroom runs the plug-in of another version (Dive Lens was updated): it must restart. */
  restartLightroom: boolean;
}

/** Capture times of the selected photos of one camera, wall-clock "YYYY-MM-DDTHH:MM:SS". */
export interface CameraRange {
  model: string | null;
  serial: string | null;
  from: string;
  to: string;
}

/** Thumbnails of the selection received so far (data URLs, by position). */
export interface SelectionPreview {
  version: number;
  thumbnails: (string | null)[];
}

/** Where a location written comes from: the chosen dive's site, or another site of the log with its position possibly edited. */
export type LocationChoice = { kind: "diveSite" } | { kind: "site"; siteId: string; lat: number | null; lon: number | null };

/** What the selection path writes (app/src-tauri/src/tag.rs, TagChoice). */
export interface TagChoice {
  /** The chosen dive, even when its details are unticked (it gives the site and the collection's name); null: no dive. */
  diveId: string | null;
  location: LocationChoice | null;
  /** The description of the selection shown (SelectionPhotos.search): needed for a dive with a profile. */
  search: number | null;
  /** Clock offsets shown, in minutes by camera key. */
  offsets: Record<string, number>;
  /** What is ticked: it alone decides what is written, the altitude included. */
  options: WriteOptions;
  /** The text for a dive without a site, in the language shown (bare, no angle brackets). */
  noSite: string;
}

/** What the diver ticked to write, on both paths (app/src-tauri/src/apply/options.rs). */
export interface WriteOptions {
  dive: boolean;
  /** Copy each photo's depth to its GPS altitude (only with the dive details). */
  altitude: boolean;
  place: boolean;
  gps: boolean;
  collections: boolean;
}

/** The photos selected in Lightroom, described for the selection path's per-photo values (app/src-tauri/src/tag/selection.rs). */
export interface SelectionPhotos {
  /** Number of the description: the counts, Suggest and Apply name it (a newer one replaces it). */
  search: number;
  /** Photos selected, with a capture time or not. */
  photos: number;
  undated: number;
  /** Cameras of the photos with a capture time, sorted by name. */
  cameras: Camera[];
}

/** The chosen dive as the counts and Suggest of the selection path take it. */
export interface DiveSpan {
  start: string;
  end: string;
}

/** The selection path's live counts for the offsets shown. */
export interface TagPreview {
  total: number;
  /** Photos taken during the chosen dive (0 without one). */
  inDive: number;
  cameras: CameraCount[];
  /** The selection's range moved by the offsets shown ("covers the selection"). */
  coverFrom: string | null;
  coverTo: string | null;
  /** The first five photos with a capture time taken outside the dive, by corrected time; empty without a dive. */
  outside: OutsidePhoto[];
  /** How many more photos are outside the dive. */
  outsideMore: number;
}

/** A selected photo taken outside the chosen dive, with the offsets shown. */
export interface OutsidePhoto {
  /** Capture time corrected by its camera's offset, wall-clock "YYYY-MM-DDTHH:MM:SS". */
  time: string;
  /** Its camera's key. */
  camera: string;
  /** Whole minutes before the dive's start (negative) or after its end (positive), never 0. */
  minutes: number;
}

/** What the selection path wrote: the number of photos tagged. */
export interface TagApplied {
  count: number;
  /** Of which with per-photo values and a depth; 0 with the dive details unticked. */
  withDepth: number;
  /** GPS or altitude were written: on Windows, a second Undo step. */
  gpsWritten: boolean;
  /** The collection the selection was put in; null when none was written. */
  collection: WrittenCollection | null;
}

/**
 * Why a command of the selection path or the catalog path failed (app/src-tauri/src/apply/):
 * the same shape for both paths.
 */
export type ApplyError =
  | {
      error:
        | "nothingChosen"
        | "notConnected"
        | "linkLost"
        | "badGps"
        | "unknownDive"
        | "unknownSite"
        | "logChanged"
        /** Tag: the selection shown must be described again (its per-photo values). Collections: the search is gone. */
        | "noPhotos"
        | "nothingToWrite";
    }
  | { error: "source"; detail: ReaderError }
  | {
      error: "lightroom";
      /**
       * "gpsNotWritten": all written but the GPS and altitude (the plugin's second write did not happen);
       * "selectionChanged" / "staleSelection": nothing written, the selection is no longer the one described.
       */
      reason:
        | "noSelection"
        | "busy"
        | "badRequest"
        | "gpsNotWritten"
        | "selectionChanged"
        | "staleSelection"
        | "staleSearch"
        | "parentNotFound"
        | "error"
        | string;
      detail: string | null;
    };

// --- The catalog path (app/src-tauri/src/collections.rs, collections/plan.rs) --------------------

export interface Camera {
  key: string;
  model: string | null;
  serial: string | null;
  photos: number;
  /** Offset last applied to this camera, in minutes. */
  remembered: number | null;
}

export interface Period {
  /** Number of the search: the counts, Suggest and Apply name it (a newer search replaces it). */
  search: number;
  /** First and last day searched, "YYYY-MM-DD". */
  from: string;
  to: string;
  photos: number;
  undated: number;
  cameras: Camera[];
}

export interface CollectionChoices {
  offsets: Record<string, number>;
  ignored: string[];
  marginMin: number;
}

export interface DiveCount {
  id: string;
  photos: number;
  inDive: number;
  cameras: number;
}

export interface CameraCount {
  key: string;
  inDives: number;
  outside: number;
}

export interface CollectionsPreview {
  dives: DiveCount[];
  cameras: CameraCount[];
  total: number;
  outside: number;
  ignored: number;
}

export interface WrittenCollection {
  /** null for a group written without a collection. */
  collection: string | null;
  count: number;
  created: boolean;
}

export interface CollectionsResult {
  /** The collections written: the groups that have a name. */
  collections: WrittenCollection[];
  photos: number;
  withDepth: number;
  /** GPS or altitude were written: on Windows, a second Undo step. */
  gpsWritten: boolean;
  emptyDives: string[];
}

// --- Settings (app/src-tauri/src/settings.rs, settings/file.rs) -------------------------------

export type Appearance = Settings["appearance"];

export interface Settings {
  version: number;
  /** Application chosen, and for each, by id: the location chosen (none: its standard location) and the diver chosen (none: no choice). */
  source: { kind: SourceKind; locations: Record<SourceKind, string>; divers: Record<SourceKind, string> };
  units: { depth: "source" | "m" | "ft"; temp: "source" | "c" | "f" };
  language: "system" | "en" | "fr" | "de";
  /** Light or dark interface; "system" follows the system's mode (spec F2). */
  appearance: "system" | "light" | "dark";
  /** Where "Create collections" (step 4 of the journey) puts the collections. */
  collections: { parent: string[]; group: string };
  logLevel: "normal" | "detailed";
  /** No longer used: kept in the file for older versions, which remembered the dive list's order. */
  diveSort: "recent" | "oldest" | "depth" | null;
  legacyImported: boolean;
  /** Look for a new version at launch, at most once a day (spec F13). */
  checkUpdates: boolean;
  /** Offer beta versions too (spec F13). */
  betaUpdates: boolean;
}

/** A settings file's dive log on this computer (spec F11). */
export interface ImportCheck {
  source: SourceInfo;
  /** The dive log is at that location. */
  found: boolean;
}

/** Why a settings file was not imported. */
export type ImportError =
  | { kind: "unreadable"; detail: string }
  | { kind: "notSettings" }
  | { kind: "notSaved"; detail: string }
  | { kind: "writeInProgress" };

/** Why a setting was not changed; writeInProgress: it would switch the dive log during a write to Lightroom. */
export type ChangeError = { kind: "notSaved"; detail: string } | { kind: "writeInProgress" };

/** A camera whose clock offset is remembered for the dive application in use (apply/offsets.rs). */
export interface RememberedOffset {
  /** The camera key, as the Clocks step names it: what "Forget" names. */
  key: string;
  model: string | null;
  serial: string | null;
  /** Minutes. */
  offset: number;
}

/** A collection set of the Lightroom catalog. */
export interface CollectionSet {
  name: string;
  children: CollectionSet[];
}

export interface AppInfo {
  version: string;
  /** "macos" or "windows". */
  os: string;
  /** The app's log file, next to the plugin's. */
  logPath: string | null;
}

/** Why looking for or installing an update failed (spec F13). */
export type UpdateFailure = "network" | "signature" | "package" | "files" | "writing" | "notInstallable";

/** Where the update stands. */
export type UpdatePhase =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "upToDate" }
  | { state: "available"; version: string }
  | { state: "downloading"; version: string; percent: number | null }
  | { state: "installing"; version: string }
  | { state: "failed"; reason: UpdateFailure; version: string | null };

export interface UpdateStatus {
  phase: UpdatePhase;
  /** The update can be installed here; otherwise it is downloaded by hand. */
  installable: boolean;
  /** Seconds since 1970. */
  lastCheck: number | null;
  /** The version whose notice was closed. */
  dismissed: string | null;
  /** Notes of the version found. */
  notesUrl: string | null;
  /** The stable version to go back to, on a beta copy. */
  back: string | null;
  /** Where to download Dive Lens by hand. */
  releasesUrl: string;
}
