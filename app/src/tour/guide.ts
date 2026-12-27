// The user guide on GitHub, opened in the browser at the passage about a screen.

import { openUrl } from "@tauri-apps/plugin-opener";
import { appInfo } from "../api";
import { lang, t } from "../i18n";
import type { TourScreen } from "./tours";

/** A screen with its section in the guide: those with a tour, and the two that block the journey. */
export type GuidePlace = TourScreen | "troubleshooting" | "whichDiver";

/** The section about `place`, in the app's language, in the guide of `version`. */
export function guideUrl(version: string, place: GuidePlace): string {
  return `https://github.com/Ventrilok/divelens/blob/v${version}/docs/user/${lang}.md#${encodeURIComponent(t(`guide.anchor.${place}`))}`;
}

/** Opens the guide of the version installed at the section about `place`. */
export async function openGuide(place: GuidePlace): Promise<void> {
  const { version } = await appInfo();
  await openUrl(guideUrl(version, place));
}

/** Where the "?" opens the guide because the screen has no tour to play; null: it plays the tour, if any. */
export function guideInsteadOfTour(o: {
  /** The screen shown, when it has a tour. */
  here: TourScreen | null;
  logFailed: boolean;
  chooseDiver: boolean;
  toursWork: boolean;
}): GuidePlace | null {
  if (o.here) return o.toursWork ? null : o.here;
  if (o.logFailed) return "troubleshooting";
  return o.chooseDiver ? "whichDiver" : null;
}
