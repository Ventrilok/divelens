// The guided tours: which bubbles each screen has, where a bubble goes, and
// when a tour starts by itself.
import { beforeEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "../i18n";
import { bubblesOf, JOURNEY_TOURS, placeBubble, startsAlone, visiblePart, type Rect, type TourScreen } from "./tours";
import type { Path } from "../journey/state";

beforeEach(() => setLanguage("en"));

const zones = (screen: TourScreen, path: Path | null) => bubblesOf(screen, path).map((b) => b.zone);

describe("bubblesOf: the bubbles of each screen, in order", () => {
  it.each<[TourScreen, Path | null, string[]]>([
    ["scope", null, ["steps", "catalog", "selection", "status"]],
    ["dives", "catalog", ["filters", "dives", "dive"]],
    ["dives", "selection", ["dives", "noDive"]],
    ["clocks", "catalog", ["suggest", "camera", "margin", "preview"]],
    ["clocks", "selection", ["suggest", "camera", "preview"]],
    ["review", "catalog", ["option", "know", "apply"]],
    ["review", "selection", ["option", "know", "apply"]],
    ["summary", "catalog", ["collections", "separately", "undo"]],
    ["settings", null, ["log", "place", "offsets"]],
  ])("%s, path %s", (screen, path, expected) => {
    expect(zones(screen, path)).toEqual(expected);
  });

  it("says what is true on the path chosen", () => {
    const text = (screen: TourScreen, path: Path, zone: string) => t(bubblesOf(screen, path).find((b) => b.zone === zone)!.text);
    expect(text("clocks", "catalog", "suggest")).toContain("in your dives");
    expect(text("clocks", "selection", "suggest")).toContain("in the dive.");
    expect(text("dives", "catalog", "dives")).toContain("The box is what counts");
    expect(text("dives", "selection", "dives")).toContain("Covers the selection");
    expect(text("clocks", "catalog", "preview")).toContain("in orange");
    expect(text("clocks", "selection", "preview")).toContain("stay attached to the dive");
  });
});

describe("visiblePart: the part of a zone its scrolling parents show", () => {
  const zone: Rect = { x: 28, y: 200, w: 1200, h: 900 };
  it("is cut by each of them", () => {
    expect(visiblePart(zone, [{ x: 28, y: 250, w: 548, h: 300 }, { x: 0, y: 0, w: 960, h: 640 }])).toEqual({ x: 28, y: 250, w: 548, h: 300 });
  });
  it("is the whole zone when nothing cuts it", () => {
    expect(visiblePart(zone, [])).toEqual(zone);
  });
  it("is empty, never negative, when the zone is out of view", () => {
    const { w, h } = visiblePart(zone, [{ x: 0, y: 0, w: 960, h: 100 }]);
    expect([w, h]).toEqual([932, 0]);
  });
});

describe("placeBubble: next to the zone, inside the window", () => {
  const win = { w: 960, h: 640 };
  const bubble = { w: 340, h: 150 };
  const inside = (p: { x: number; y: number }) => {
    expect(p.x).toBeGreaterThanOrEqual(8);
    expect(p.y).toBeGreaterThanOrEqual(8);
    expect(p.x + bubble.w).toBeLessThanOrEqual(win.w - 8);
    expect(p.y + bubble.h).toBeLessThanOrEqual(win.h - 8);
  };
  it("below, centred on it", () => {
    expect(placeBubble({ x: 200, y: 100, w: 400, h: 50 }, bubble, win)).toEqual({ x: 230, y: 168 });
  });
  it("above when there is no room below", () => {
    expect(placeBubble({ x: 200, y: 560, w: 400, h: 50 }, bubble, win)).toEqual({ x: 230, y: 392 });
  });
  it("on the right, then on the left, of a zone as tall as the window", () => {
    expect(placeBubble({ x: 28, y: 100, w: 548, h: 480 }, bubble, win)).toEqual({ x: 594, y: 265 });
    expect(placeBubble({ x: 592, y: 100, w: 340, h: 480 }, bubble, win)).toEqual({ x: 234, y: 265 });
  });
  it("never out of the window for a zone near an edge", () => {
    for (const zone of [{ x: 0, y: 0, w: 30, h: 30 }, { x: 930, y: 600, w: 30, h: 40 }, { x: 0, y: 600, w: 960, h: 40 }]) {
      inside(placeBubble(zone, bubble, win));
    }
  });
  it("in the bottom right corner of a zone that fills the window", () => {
    const p = placeBubble({ x: 0, y: 0, w: 960, h: 640 }, bubble, win);
    expect(p).toEqual({ x: 600, y: 470 });
    inside(p);
  });
});

describe("startsAlone: a tour starts by itself", () => {
  const first = { screen: "dives" as TourScreen, ready: true, seen: [], offered: false };
  it("the first time a step shows its content", () => {
    for (const screen of JOURNEY_TOURS) expect(startsAlone({ ...first, screen }), screen).toBe(true);
    expect(startsAlone({ ...first, seen: ["scope"] })).toBe(true);
  });
  it("never in Settings, nor with no screen to show", () => {
    expect(startsAlone({ ...first, screen: "settings" })).toBe(false);
    expect(startsAlone({ ...first, screen: null })).toBe(false);
  });
  it("not once seen, nor before the content is there", () => {
    expect(startsAlone({ ...first, seen: ["dives"] })).toBe(false);
    expect(startsAlone({ ...first, ready: false })).toBe(false);
  });
  it("not twice in the same visit, when the content went away and came back", () => {
    expect(startsAlone({ ...first, offered: true })).toBe(false);
  });
});
