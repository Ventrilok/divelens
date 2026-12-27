import type { RefObject } from "react";
import { t } from "../i18n";
import logo from "../../icon-source/logo-color.svg";
import { Icon } from "./Icon";

/** Logo and name on the left, the "?" and the Settings gear on the right (spec F1). */
export function Header({
  onHelp,
  helpDisabled,
  helpRef,
  onSettings,
  settingsDisabled,
  inSettings,
}: {
  /** Plays the guided tour of the screen, or opens the user guide where there is none. */
  onHelp: () => void;
  /** Lightroom is being written to, or the screen has nothing to show yet. */
  helpDisabled: boolean;
  helpRef: RefObject<HTMLButtonElement | null>;
  onSettings: () => void;
  /** Lightroom is being written to: Settings stay closed. */
  settingsDisabled: boolean;
  inSettings: boolean;
}) {
  return (
    <header className="app-header">
      <div className="brand">
        <img src={logo} alt="" className="brand-logo" />
        <span>Dive Lens</span>
      </div>
      <div className="header-buttons">
        <button
          ref={helpRef}
          type="button"
          className="gear"
          aria-label={t("nav.help")}
          title={t("nav.help")}
          disabled={helpDisabled}
          onClick={onHelp}
        >
          <Icon name="help" size={20} />
        </button>
        <button
          type="button"
          className="gear"
          aria-label={t("nav.settings")}
          title={t("nav.settings")}
          aria-pressed={inSettings}
          disabled={settingsDisabled}
          onClick={onSettings}
        >
          <Icon name="settings" size={20} />
        </button>
      </div>
    </header>
  );
}
