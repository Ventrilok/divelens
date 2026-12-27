// The links to the user guide: their address, a real section in each
// language, and when the "?" opens the guide in place of a tour.
import { beforeEach, describe, expect, it } from "vitest";
import de from "../../../docs/user/de.md?raw";
import en from "../../../docs/user/en.md?raw";
import fr from "../../../docs/user/fr.md?raw";
import { setLanguage, t, type Lang } from "../i18n";
import { guideInsteadOfTour, guideUrl, type GuidePlace } from "./guide";
import { JOURNEY_TOURS } from "./tours";

beforeEach(() => setLanguage("en"));

/** The anchors GitHub gives the headings: lower case, no punctuation, each space a hyphen. */
const anchorsOf = (guide: string) =>
  [...guide.matchAll(/^#+ (.+)$/gm)].map((m) => m[1].toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").replace(/ /g, "-"));

const places: GuidePlace[] = [...JOURNEY_TOURS, "settings", "troubleshooting", "whichDiver"];

describe("guideUrl", () => {
  it.each<[Lang, string]>([["en", en], ["fr", fr], ["de", de]])("leads to a section of the guide: %s", (language, guide) => {
    setLanguage(language);
    for (const place of places) expect(anchorsOf(guide), place).toContain(t(`guide.anchor.${place}`));
  });

  it("is the guide of the version installed, in the app's language", () => {
    expect(guideUrl("2.4.0-beta.2", "review")).toBe("https://github.com/Ventrilok/divelens/blob/v2.4.0-beta.2/docs/user/en.md#step-4--review--apply");
    setLanguage("fr");
    expect(guideUrl("2.4.0", "troubleshooting")).toBe("https://github.com/Ventrilok/divelens/blob/v2.4.0/docs/user/fr.md#11-d%C3%A9pannage");
  });
});

describe("guideInsteadOfTour: what the \"?\" opens", () => {
  const step = { logFailed: false, chooseDiver: false, here: "dives" as const, toursWork: true };
  it("the tour, where there is one", () => {
    expect(guideInsteadOfTour(step)).toBeNull();
  });
  it("the guide, on a screen that blocks the journey", () => {
    expect(guideInsteadOfTour({ ...step, here: null, logFailed: true })).toBe("troubleshooting");
    expect(guideInsteadOfTour({ ...step, here: null, chooseDiver: true })).toBe("whichDiver");
  });
  it("the tour of Settings, whatever the dive log behind", () => {
    expect(guideInsteadOfTour({ ...step, here: "settings", logFailed: true })).toBeNull();
    expect(guideInsteadOfTour({ ...step, here: "settings", chooseDiver: true })).toBeNull();
  });
  it("the guide at the current screen, on a system that cannot show a tour", () => {
    expect(guideInsteadOfTour({ ...step, toursWork: false })).toBe("dives");
  });
  it("nothing while the dive log is read", () => {
    expect(guideInsteadOfTour({ ...step, here: null, toursWork: false })).toBeNull();
  });
});
