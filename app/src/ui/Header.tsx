import type { RefObject } from "react";
import { t } from "../i18n";
import logo from "../../icon-source/logo-color.svg";
import { Icon } from "./Icon";

/** Logo and name on the left, the guided tour, the user guide ("?") and the Settings gear on the right (spec F1). */
export function Header({
  onTour,
  tourDisabled,
  tourRef,
  onGuide,
  onSettings,
  settingsDisabled,
  inSettings,
}: {
  /** Plays the guided tour of the screen. */
  onTour: () => void;
  /** Lightroom is being written to, or the screen has no tour to play. */
  tourDisabled: boolean;
  tourRef: RefObject<HTMLButtonElement | null>;
  /** Opens the user guide at the screen's section; null while the dive log is read. */
  onGuide: (() => void) | null;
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
          ref={tourRef}
          type="button"
          className="gear"
          aria-label={t("nav.tour")}
          title={t("nav.tour")}
          disabled={tourDisabled}
          onClick={onTour}
        >
          <Icon name="compass" size={20} />
        </button>
        <button
          type="button"
          className="gear"
          aria-label={t("nav.guide")}
          title={t("nav.guide")}
          disabled={!onGuide}
          onClick={() => onGuide?.()}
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
