// Cameras and clock offsets at step 3 of the journey (spec F5).

import type { Camera } from "../types";

/** Offsets are whole minutes, at most ±24 h. */
export const MAX_OFFSET_MIN = 24 * 60;
/** The slider covers every time zone, in quarter hours. */
export const SLIDER_RANGE_MIN = 14 * 60;
export const SLIDER_STEP_MIN = 15;

/** Surface photos margin: 5-minute steps up to 2 h. */
export const MARGIN_STEP_MIN = 5;
export const MAX_MARGIN_MIN = 120;

const MINUS = "−";

export function clampOffset(min: number): number {
  return Math.max(-MAX_OFFSET_MIN, Math.min(MAX_OFFSET_MIN, min));
}

export function clampMargin(min: number): number {
  return Math.max(0, Math.min(MAX_MARGIN_MIN, min));
}

/** Offset a camera starts with: the one last applied to it, else none. */
export function initialOffsets(cameras: Camera[]): Record<string, number> {
  return Object.fromEntries(cameras.map((c) => [c.key, c.remembered ?? 0]));
}

/**
 * Offsets once the cameras change (selection path, a new selection): a
 * camera still there keeps the offset shown, a new one starts from the
 * offset last applied to it, else none.
 */
export function keepOffsets(shown: Record<string, number>, cameras: Camera[]): Record<string, number> {
  return Object.fromEntries(cameras.map((c) => [c.key, shown[c.key] ?? c.remembered ?? 0]));
}

/** Offset as its field shows it: "+04:01", "+00:00", "−00:30". */
export function offsetField(min: number): string {
  return entryText(startEntry(min));
}

/** An offset being typed: up to two digits for the hours, then for the minutes. */
export interface OffsetEntry {
  negative: boolean;
  hours: string;
  minutes: string;
  /** The next digit goes to the minutes. */
  onMinutes: boolean;
  /** Nothing typed yet: the next digit replaces the offset shown. */
  fresh: boolean;
}

export function startEntry(min: number): OffsetEntry {
  const a = Math.abs(min);
  const two = (n: number) => String(n).padStart(2, "0");
  return { negative: min < 0, hours: two(Math.floor(a / 60)), minutes: two(a % 60), onMinutes: false, fresh: true };
}

/** The entry once `char` is typed; the same entry when it is refused. */
export function typeOffset(e: OffsetEntry, char: string): OffsetEntry {
  if (char === "+") return { ...e, negative: false };
  if (char === "-" || char === MINUS) return { ...e, negative: true };
  if (char === ":") return { ...e, minutes: e.fresh ? "" : e.minutes, onMinutes: true, fresh: false };
  if (!/^[0-9]$/.test(char)) return e;
  const from = e.fresh ? { ...e, hours: "", minutes: "", onMinutes: false, fresh: false } : e;
  const next =
    from.onMinutes || from.hours.length === 2
      ? { ...from, minutes: from.minutes + char, onMinutes: true }
      : { ...from, hours: from.hours + char };
  const refused = next.minutes.length > 2 || Number(next.minutes) > 59 || Math.abs(entryOffset(next)) > MAX_OFFSET_MIN;
  return refused ? e : next;
}

/** Backspace: removes the last digit, or every digit when nothing is typed yet. */
export function eraseOffset(e: OffsetEntry): OffsetEntry {
  if (e.fresh) return { ...e, hours: "", minutes: "", onMinutes: false, fresh: false };
  if (e.minutes) return { ...e, minutes: e.minutes.slice(0, -1) };
  return { ...e, hours: e.hours.slice(0, -1), onMinutes: false };
}

export function entryText(e: OffsetEntry): string {
  return `${e.negative ? MINUS : "+"}${e.hours}:${e.minutes}`;
}

/** The entry in minutes; a missing digit counts as zero. */
export function entryOffset(e: OffsetEntry): number {
  const min = Number(e.hours) * 60 + Number(e.minutes);
  // 0 - min: never −0.
  return e.negative ? 0 - min : min;
}
