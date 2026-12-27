// The links to the user guide: their address, a real section in each
// language, and which one the "?" opens.
import { beforeEach, describe, expect, it } from "vitest";
import de from "../../../docs/user/de.md?raw";
import en from "../../../docs/user/en.md?raw";
import fr from "../../../docs/user/fr.md?raw";
import { setLanguage, t, type Lang } from "../i18n";
import { guidePlace, guideUrl, type GuidePlace } from "./guide";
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

describe("guidePlace: the section the \"?\" opens", () => {
  it("that of the screen shown, Settings too when the dive log behind is in error", () => {
    expect(guidePlace("dives", false, false)).toBe("dives");
    expect(guidePlace("settings", true, false)).toBe("settings");
    expect(guidePlace("settings", false, true)).toBe("settings");
  });
  it("the one that helps, on a screen that blocks the journey", () => {
    expect(guidePlace(null, true, false)).toBe("troubleshooting");
    expect(guidePlace(null, false, true)).toBe("whichDiver");
  });
  it("none while the dive log is read", () => {
    expect(guidePlace(null, false, false)).toBeNull();
  });
});
