// Texts and file choosers of the dive applications, as the back end
// describes each one (core/src/apps.rs): no screen knows any application.

import { open } from "@tauri-apps/plugin-dialog";
import { fill, lang, t } from "./i18n";
import type { AppTexts, DiveApp, ReaderError, Settings, SourceKind } from "./types";

let apps: DiveApp[] = [];

/** The dive applications available on this system, in the order Settings lists them (set once, at start). */
export function setApps(list: DiveApp[]): void {
  apps = list;
}

export const availableApps = (): readonly DiveApp[] => apps;

/**
 * Stands in for the applications when the back end could not list them
 * (never expected): the screens still show, with the id as name and no texts.
 */
function unlisted(id: SourceKind): DiveApp {
  const problem = { title: id, text: "" };
  const texts: AppTexts = {
    log: id,
    logHint: "",
    reading: "",
    read: {},
    fileType: id,
    locate: null,
    problems: { notFound: problem, notADiveLog: problem, database: problem },
  };
  return { id, name: id, choose: { file: [], folder: true }, texts: { en: texts, fr: texts, de: texts } };
}

/**
 * The application used for `kind`, as the back end resolves it: that one when
 * this system has it, else the first one available.
 */
export function appOf(kind: SourceKind): DiveApp {
  return apps.find((a) => a.id === kind) ?? apps[0] ?? unlisted(kind);
}

/** What the screens say of `app`, in the interface language. */
export const appTexts = (app: DiveApp): AppTexts => app.texts[lang];

export const sourceName = (kind: SourceKind) => appOf(kind).name;

/** What went wrong, as the screens tell it: the reader's error when the application explains it, else "database". */
export function errorKind(app: DiveApp, error: ReaderError): string {
  // An own key only (Object.hasOwn needs a newer WebView than macOS 11's).
  return Object.prototype.hasOwnProperty.call(appTexts(app).problems, error.kind) ? error.kind : "database";
}

/** Whether the error screen offers System Settings first: macOS refused access and the application explains it. */
export const opensSystemSettings = (kind: string): boolean => kind === "accessDenied";

/** Title or explanation of a reader error, worded for the application. */
export function errorText(app: DiveApp, error: ReaderError, field: "title" | "text"): string {
  return appTexts(app).problems[errorKind(app, error)][field];
}

/** What Settings says once the log is read, with its counts. */
export function readText(app: DiveApp, format: string, counts: { dives: string; sites: string }): string {
  const read = appTexts(app).read;
  return fill(read[format] ?? Object.values(read)[0] ?? "", counts);
}

/** The buttons choosing a log of `app`: a file and a folder, or the one kind it is. */
export function chooseButtons(app: DiveApp, single: string = t("settings.choose")): { folder: boolean; label: string }[] {
  const file = app.choose.file !== null;
  if (file && app.choose.folder) {
    return [
      { folder: false, label: t("settings.chooseFile") },
      { folder: true, label: t("settings.chooseFolder") },
    ];
  }
  return [{ folder: !file, label: single }];
}

/** The settings' locations with `app`'s set to `path` (null: its standard location). */
export function withLocation(source: Settings["source"], app: DiveApp, path: string | null): Settings["source"] {
  const locations = { ...source.locations };
  if (path === null) delete locations[app.id];
  else locations[app.id] = path;
  return { ...source, locations };
}

/** The settings' divers with `name` chosen for `app`; the other applications' stay. */
export function withDiver(source: Settings["source"], app: DiveApp, name: string): Settings["source"] {
  return { ...source, divers: { ...source.divers, [app.id]: name } };
}

/** Asks for a log of `app` next to `current`: a file, or (folder) a folder. Null when cancelled. */
export async function chooseLog(app: DiveApp, current: string | undefined, folder = false): Promise<string | null> {
  const parent = current?.replace(/[/\\][^/\\]*$/, "");
  const picked = await open({
    multiple: false,
    directory: folder,
    defaultPath: (folder ? current : parent) || undefined,
    filters: folder ? undefined : [{ name: appTexts(app).fileType, extensions: app.choose.file ?? [] }],
  });
  return typeof picked === "string" ? picked : null;
}
