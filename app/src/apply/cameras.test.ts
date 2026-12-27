import { describe, expect, it } from "vitest";
import {
  clampMargin,
  clampOffset,
  entryOffset,
  entryText,
  eraseOffset,
  initialOffsets,
  keepOffsets,
  offsetField,
  startEntry,
  typeOffset,
} from "./cameras";
import type { Camera } from "../types";

describe("clock offsets", () => {
  it("keeps offsets and margin in range", () => {
    expect(clampOffset(25 * 60)).toBe(24 * 60);
    expect(clampOffset(-25 * 60)).toBe(-24 * 60);
    expect(clampMargin(-5)).toBe(0);
    expect(clampMargin(500)).toBe(120);
  });

  it("writes an offset with its sign and two-digit hours", () => {
    expect([241, 0, -30, 1440].map(offsetField)).toEqual(["+04:01", "+00:00", "−00:30", "+24:00"]);
  });

  const type = (s: string, from = 0) => [...s].reduce(typeOffset, startEntry(from));
  const typed = (s: string, from = 0) => entryOffset(type(s, from));

  it("fills the hours, then the minutes", () => {
    expect(typed("0230")).toBe(150);
    expect(typed("2:30")).toBe(150);
    expect(typed("2")).toBe(120);
    expect(typed("2:3")).toBe(123);
    expect(typed("0230", -60)).toBe(-150);
    // ":" keeps the hours shown.
    expect(typed(":45", 150)).toBe(165);
    expect(entryText(type(""))).toBe("+00:00");
    expect(entryText(type("2:"))).toBe("+2:");
  });

  it("sets the sign at any time", () => {
    expect(typed("-", 150)).toBe(-150);
    expect(typed("−", 150)).toBe(-150);
    expect(typed("+", -150)).toBe(150);
    expect(typed("-0230")).toBe(-150);
    expect(typed("02-30")).toBe(-150);
    expect(entryText(type("-"))).toBe("−00:00");
    expect(Object.is(typed("-"), 0)).toBe(true);
  });

  it("refuses any other character, and a digit out of range", () => {
    expect(typed("10 min")).toBe(600);
    expect(typed("ab c", 150)).toBe(150);
    expect(typed("0275")).toBe(127);
    expect(typed("25")).toBe(120);
    expect(typed("2401")).toBe(1440);
    expect(typed("02301")).toBe(150);
  });

  it("erases the last digit, or the whole offset not typed over yet", () => {
    expect(entryText(eraseOffset(type("0230")))).toBe("+02:3");
    expect(entryText(eraseOffset(type("2:")))).toBe("+:");
    expect(entryText(eraseOffset(startEntry(150)))).toBe("+:");
    // Back in the hours once the minutes are gone.
    expect(entryText(typeOffset(eraseOffset(type("2:")), "3"))).toBe("+3:");
  });

  it("starts from each camera's remembered offset", () => {
    const cam = (key: string, remembered: number | null): Camera => ({ key, model: key, serial: null, photos: 1, remembered });
    expect(initialOffsets([cam("a", 240), cam("b", null)])).toEqual({ a: 240, b: 0 });
  });

  it("keeps the offsets shown when the selection's cameras change", () => {
    const cam = (key: string, remembered: number | null): Camera => ({ key, model: key, serial: null, photos: 1, remembered });
    // The TG-7 set by hand stays; the GoPro arrives with its remembered
    // offset, the phone with none; the camera no longer selected goes.
    expect(keepOffsets({ tg7: 245, gone: 60 }, [cam("tg7", 240), cam("gopro", -30), cam("phone", null)])).toEqual({
      tg7: 245,
      gopro: -30,
      phone: 0,
    });
    // A shown offset of 0 is kept too, not replaced by the remembered one.
    expect(keepOffsets({ tg7: 0 }, [cam("tg7", 240)])).toEqual({ tg7: 0 });
  });
});
