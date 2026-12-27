// The guided tours: which bubbles each screen has, where a bubble goes, and
// when a tour starts by itself. Pure; Tour.tsx draws them.

import type { Key } from "../i18n";
import type { Path } from "../journey/state";

/** The five steps in order: the tours that start by themselves, all stopped by "Skip". */
export const JOURNEY_TOURS = ["scope", "dives", "clocks", "review", "summary"] as const;
export type TourScreen = (typeof JOURNEY_TOURS)[number] | "settings";

/** A bubble and the zone it lights: the element whose `data-tour` is `zone` (the first one, when several are). */
export interface Bubble {
  zone: string;
  title: Key;
  text: Key;
}

type Words = Key extends infer K ? (K extends `tour.${infer Z}.title` ? Z : never) : never;
const bubble = (zone: Words): Bubble => ({ zone, title: `tour.${zone}.title`, text: `tour.${zone}.text` });

/** The bubbles of a screen, on the path chosen. */
export function bubblesOf(screen: TourScreen, path: Path | null): Bubble[] {
  const onSelection = path === "selection";
  switch (screen) {
    case "scope":
      return [bubble("steps"), bubble("catalog"), bubble("selection"), bubble("status")];
    case "dives":
      return onSelection
        ? [{ zone: "dives", title: "tour.dives.selectionTitle", text: "tour.dives.selectionText" }, bubble("noDive")]
        : [bubble("filters"), bubble("dives"), bubble("dive")];
    case "clocks":
      return onSelection
        ? [
            { ...bubble("suggest"), text: "tour.suggest.selectionText" },
            bubble("camera"),
            { ...bubble("preview"), text: "tour.preview.selectionText" },
          ]
        : [bubble("suggest"), bubble("camera"), bubble("margin"), bubble("preview")];
    case "review":
      return [bubble("option"), bubble("know"), bubble("apply")];
    case "summary":
      return [bubble("collections"), bubble("separately"), bubble("undo")];
    case "settings":
      return [bubble("log"), bubble("place"), bubble("offsets")];
  }
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The part of `zone` that `clips`, its scrolling parents, all show; empty when out of view. */
export function visiblePart(zone: Rect, clips: Rect[]): Rect {
  return clips.reduce((r, c) => {
    const x = Math.max(r.x, c.x);
    const y = Math.max(r.y, c.y);
    return {
      x,
      y,
      w: Math.max(0, Math.min(r.x + r.w, c.x + c.w) - x),
      h: Math.max(0, Math.min(r.y + r.h, c.y + c.h) - y),
    };
  }, zone);
}

/** Between the zone and its bubble. */
const GAP = 18;
/** Kept free along the window's edges. */
const EDGE = 8;

/** Where the bubble goes: below the zone, else above, right, left, else in the zone's bottom right corner. */
export function placeBubble(zone: Rect, bubble: { w: number; h: number }, win: { w: number; h: number }): { x: number; y: number } {
  const inX = (x: number) => Math.max(EDGE, Math.min(x, win.w - bubble.w - EDGE));
  const inY = (y: number) => Math.max(EDGE, Math.min(y, win.h - bubble.h - EDGE));
  const right = zone.x + zone.w;
  const bottom = zone.y + zone.h;
  const centred = { x: inX(zone.x + zone.w / 2 - bubble.w / 2), y: inY(zone.y + zone.h / 2 - bubble.h / 2) };
  if (bottom + GAP + bubble.h <= win.h - EDGE) return { x: centred.x, y: bottom + GAP };
  if (zone.y - GAP - bubble.h >= EDGE) return { x: centred.x, y: zone.y - GAP - bubble.h };
  if (right + GAP + bubble.w <= win.w - EDGE) return { x: right + GAP, y: centred.y };
  if (zone.x - GAP - bubble.w >= EDGE) return { x: zone.x - GAP - bubble.w, y: centred.y };
  return { x: inX(right - bubble.w - 20), y: inY(bottom - bubble.h - 20) };
}

/** Whether the tour of `screen` starts by itself; `offered`: it already did in this visit of the screen. */
export function startsAlone(o: { screen: TourScreen | null; ready: boolean; seen: string[]; offered: boolean }): boolean {
  return o.screen !== null && o.screen !== "settings" && o.ready && !o.offered && !o.seen.includes(o.screen);
}
