// When the dive application shows another time. Fictional dives and
// application only. Texts are compared word for word with the specification
// (F4, F5). Runs in UTC+14 (vitest.config.ts): every time below is a
// wall-clock time and must come out as written.
import { beforeEach, describe, expect, it } from "vitest";
import guideDe from "../../../docs/user/de.md?raw";
import guideEn from "../../../docs/user/en.md?raw";
import guideFr from "../../../docs/user/fr.md?raw";
import { setLanguage, type Lang } from "../i18n";
import type { Dive } from "../types";
import { guideUrl, shownTimeLine, shownTimeNotice } from "./shownTime";

beforeEach(() => setLanguage("en"));

const dive = (shownStart: string | null): Dive => ({
  id: "d1",
  number: 12,
  start: "2025-12-31T14:00:00",
  shownStart,
  end: "2025-12-31T14:50:00",
  durationS: 3000,
  maxDepthM: 18,
  tempHighC: 27,
  tempLowC: 26,
  rating: null,
  site: { id: "s1", name: "Blue Arch", location: null, country: null, lat: null, lon: null },
  hasProfile: true,
  invalid: false,
  notes: null,
});
const same = dive(null);
const other = dive("2025-12-31T15:00:00");

describe("shownTimeLine", () => {
  it("tells the time the dive application shows, in every language", () => {
    const line = (lang: Lang) => {
      setLanguage(lang);
      return shownTimeLine(other, "BlueDive");
    };
    expect(line("en")).toBe("dive computer's time · BlueDive shows 15:00");
    expect(line("fr")).toBe("heure de l'ordinateur de plongée · BlueDive affiche 15:00");
    expect(line("de")).toBe("Uhrzeit des Tauchcomputers · BlueDive zeigt 15:00");
  });

  it("gives the date too when the day is another one, in every language", () => {
    const line = (lang: Lang) => {
      setLanguage(lang);
      return shownTimeLine(dive("2026-01-01T02:00:00"), "BlueDive");
    };
    expect(line("en")).toBe("dive computer's time · BlueDive shows 1 Jan 2026, 02:00");
    expect(line("fr")).toBe("heure de l'ordinateur de plongée · BlueDive affiche 1 janv. 2026, 02:00");
    expect(line("de")).toBe("Uhrzeit des Tauchcomputers · BlueDive zeigt 1. Jan. 2026, 02:00");
  });

  it("names the dive application in use", () => {
    expect(shownTimeLine(other, "OtherLog")).toBe("dive computer's time · OtherLog shows 15:00");
  });

  it("says nothing when the dive application shows the time used", () => {
    expect(shownTimeLine(same, "BlueDive")).toBeNull();
  });
});

describe("shownTimeNotice", () => {
  it("counts the dives concerned, in every language", () => {
    const notice = (lang: Lang, dives: Dive[]) => {
      setLanguage(lang);
      return shownTimeNotice(dives, "BlueDive");
    };
    expect(notice("en", [other, same])).toBe("1 dive has a different time in BlueDive. Dive Lens uses the dive computer's.");
    expect(notice("en", [other, same, other])).toBe("2 dives have a different time in BlueDive. Dive Lens uses the dive computer's.");
    expect(notice("fr", [other, same])).toBe("1 plongée a une autre heure dans BlueDive. Dive Lens utilise celle de l'ordinateur de plongée.");
    expect(notice("fr", [other, same, other])).toBe(
      "2 plongées ont une autre heure dans BlueDive. Dive Lens utilise celle de l'ordinateur de plongée.",
    );
    expect(notice("de", [other, same])).toBe(
      "1 Tauchgang hat in BlueDive eine andere Uhrzeit. Dive Lens verwendet die des Tauchcomputers.",
    );
    expect(notice("de", [other, same, other])).toBe(
      "2 Tauchgänge haben in BlueDive eine andere Uhrzeit. Dive Lens verwendet die des Tauchcomputers.",
    );
  });

  it("says nothing when no dive is concerned", () => {
    expect(shownTimeNotice([], "BlueDive")).toBeNull();
    expect(shownTimeNotice([same, same], "BlueDive")).toBeNull();
  });
});

describe("guideUrl", () => {
  const guides: Record<Lang, string> = { en: guideEn, fr: guideFr, de: guideDe };

  /** The anchors GitHub gives the headings: lower case, punctuation removed, spaces as hyphens. */
  const anchors = (guide: string) =>
    [...guide.matchAll(/^#+ (.*)$/gm)].map((m) => m[1].toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/ /g, "-"));

  it.each(["en", "fr", "de"] as const)("opens the guide on GitHub at a heading it has (%s)", (lang) => {
    const [page, anchor] = guideUrl(lang).split("#");
    expect(page).toBe(`https://github.com/Ventrilok/divelens/blob/main/docs/user/${lang}.md`);
    expect(anchors(guides[lang])).toContain(anchor);
  });
});
