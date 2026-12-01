// Shown instead of a screen when the dive log cannot be opened.

import { useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { setSourcePath } from "../api";
import { Icon } from "../ui/Icon";
import { changeErrorText } from "../diveLog";
import { t } from "../i18n";
import { appOf, appTexts, chooseButtons, chooseLog, errorKind, errorText, opensSystemSettings } from "../sourceText";
import type { LoadError } from "../types";

/** Errors where the log is not at the location: trying again changes nothing, another location is needed. */
const ELSEWHERE = ["notFound", "notADiveLog", "severalLogs"];

/** macOS's Privacy & Security page "Files & Folders" (only macOS words the refused-access error). */
const FILES_AND_FOLDERS = "x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?Privacy_FilesAndFolders";

export function SourceError({ failure, onRetry }: { failure: LoadError; onRetry: () => void }) {
  const app = appOf(failure.source.kind);
  const kind = errorKind(app, failure.error);
  const canRetry = !ELSEWHERE.includes(kind);
  // Why the location chosen was not saved (a ChangeError), or null.
  const [refused, setRefused] = useState<unknown>(null);

  const locate = async (folder: boolean) => {
    const picked = await chooseLog(app, failure.source.path, folder);
    if (!picked) return;
    try {
      await setSourcePath(picked);
    } catch (e) {
      setRefused(e);
      return;
    }
    setRefused(null);
    onRetry();
  };

  const settings = opensSystemSettings(kind);
  const retry = canRetry && (
    <button type="button" className="btn btn-s" onClick={onRetry}>
      {t("err.retry")}
    </button>
  );

  return (
    <main className="screen screen-center">
      <div className="card empty-state">
        <div className="empty-icon">
          <Icon name="database" size={24} />
        </div>
        <h1>{errorText(app, failure.error, "title")}</h1>
        <p className="muted">{errorText(app, failure.error, "text")}</p>
        <p className="path">{failure.source.path}</p>
        {/* A refused access has no detail of its own: its path is shown just above. */}
        {kind === "database" && failure.error.kind !== "accessDenied" && <p className="path">{failure.error.detail}</p>}
        {refused !== null && (
          <p className="set-error" role="alert">
            <Icon name="warn" size={16} />
            {changeErrorText(refused)}
          </p>
        )}
        <div className="actions">
          {settings && (
            <button type="button" className="btn btn-p" onClick={() => openUrl(FILES_AND_FOLDERS)}>
              {t("err.openSettings")}
            </button>
          )}
          {/* With the System Settings button, the log is located last; otherwise first, as the main button. */}
          {settings && retry}
          {chooseButtons(app, appTexts(app).locate ?? t("settings.choose")).map((b, i) => (
            <button
              key={b.label}
              type="button"
              className={!settings && i === 0 ? "btn btn-p" : "btn btn-s"}
              onClick={() => locate(b.folder)}
            >
              {b.label}
            </button>
          ))}
          {!settings && retry}
        </div>
      </div>
    </main>
  );
}
