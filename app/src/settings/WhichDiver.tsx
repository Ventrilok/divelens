// Shown instead of the journey when the dive log holds several divers and
// none of them is chosen: whose dives to show (spec F2).

import { useState } from "react";
import { updateSettings } from "../api";
import { Icon } from "../ui/Icon";
import { changeErrorText } from "../diveLog";
import { t, tn } from "../i18n";
import { appOf, withDiver } from "../sourceText";
import type { DiveLog, Settings } from "../types";

export function WhichDiver({ log, source }: { log: DiveLog; source: Settings["source"] }) {
  const [picked, setPicked] = useState<string | null>(null);
  // Why the diver chosen was not saved (a ChangeError), or null.
  const [refused, setRefused] = useState<unknown>(null);

  // Once saved, the app reads the log again: another diver is another log.
  const choose = async () => {
    if (picked === null) return;
    try {
      await updateSettings({ source: withDiver(source, appOf(log.source.kind), picked) });
    } catch (e) {
      setRefused(e);
      return;
    }
    setRefused(null);
  };

  return (
    <main className="screen screen-center">
      <div className="card empty-state">
        <div className="empty-icon">
          <Icon name="database" size={24} />
        </div>
        <h1 id="which-diver">{t("diver.title")}</h1>
        <p className="muted">{t("diver.text")}</p>
        <div className="option-list divers" role="radiogroup" aria-labelledby="which-diver">
          {log.divers.map((d) => (
            <label key={d.name} className="option">
              <input type="radio" name="diver" checked={picked === d.name} onChange={() => setPicked(d.name)} />
              <span className="option-name">{d.name}</span>
              <span className="cnt">{tn("source.dives", d.dives)}</span>
            </label>
          ))}
        </div>
        {refused !== null && (
          <p className="set-error" role="alert">
            <Icon name="warn" size={16} />
            {changeErrorText(refused)}
          </p>
        )}
        <div className="actions">
          <button type="button" className="btn btn-p" disabled={picked === null} onClick={choose}>
            {t("diver.continue")}
          </button>
        </div>
      </div>
    </main>
  );
}
