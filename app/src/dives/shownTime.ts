// When the dive application shows another time than the one used, the dive
// computer's (spec F4, F5): the line of the dive's card, the one of the bottom
// bar, and where the user guide explains it.

import { t, tn, type Lang } from "../i18n";
import { formatOtherTime } from "../ui/format";
import type { Dive } from "../types";

/** The dive's card: the time `app` shows, with its day when it is another one; null when it shows the time used. */
export function shownTimeLine(dive: Dive, app: string): string | null {
  if (dive.shownStart === null) return null;
  return t("detail.shownTime", { app, time: formatOtherTime(dive.shownStart, dive.start) });
}

/** The bottom bar: how many of `dives` have a different time in `app`; null when none has. */
export function shownTimeNotice(dives: Dive[], app: string): string | null {
  const n = dives.filter((d) => d.shownStart !== null).length;
  return n > 0 ? tn("journey.dives.otherTime", n, { app }) : null;
}

/** The guide's heading, as GitHub makes its anchor (checked against docs/user/ by a test). */
const guideAnchors: Record<Lang, string> = {
  en: "a-different-time-in-bluedive",
  fr: "une-autre-heure-dans-bluedive",
  de: "eine-andere-uhrzeit-in-bluedive",
};

/** The user guide on GitHub, at the troubleshooting paragraph on different times. */
export function guideUrl(lang: Lang): string {
  return `https://github.com/Ventrilok/divelens/blob/main/docs/user/${lang}.md#${guideAnchors[lang]}`;
}
