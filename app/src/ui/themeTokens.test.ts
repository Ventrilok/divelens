// The stylesheet's two themes (spec F2, "Appearance"): every colour is a
// variable, and the light theme gives each one a value, so that no screen
// keeps a dark colour in light (or the reverse).
import { describe, expect, it } from "vitest";
import css from "../App.css?raw";

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start, `${selector} block`).toBeGreaterThanOrEqual(0);
  return css.slice(start, css.indexOf("\n}", start) + 2);
}

const dark = block(":root");
const light = block(':root[data-theme="light"]');
const names = (b: string) => new Set([...b.matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1]));

describe("the stylesheet's themes", () => {
  it("gives the light theme a value for every variable of the dark one", () => {
    expect([...names(light)].sort()).toEqual([...names(dark)].sort());
  });
  it("tells the system which controls to draw", () => {
    expect(dark).toMatch(/color-scheme: dark;/);
    expect(light).toMatch(/color-scheme: light;/);
  });
  it("writes no colour outside the two themes", () => {
    const rules = css.replace(dark, "").replace(light, "");
    expect(rules.match(/#[0-9a-fA-F]{3,8}\b|%23[0-9a-fA-F]{3,8}|rgba?\(/g)).toBeNull();
  });
  it("keeps light text and controls readable on their backgrounds", () => {
    const value = new Map([...light.matchAll(/^\s*(--[\w-]+): (#[0-9a-f]{6});/gm)].map((m) => [m[1], m[2]]));
    const luminance = (name: string) => {
      const hex = value.get(name);
      expect(hex, name).toBeDefined();
      const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex!.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: string, b: string) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    // Text: 4.5:1 (WCAG AA).
    const text: [string, string][] = [
      ["--text", "--bg"], ["--text", "--card"], ["--text-2", "--card"], ["--text-3", "--card"],
      ["--muted", "--bg"], ["--muted", "--card"], ["--muted", "--accent-faint"], ["--muted", "--accent-focus"],
      ["--accent-strong", "--card"], ["--accent-text", "--accent-soft"], ["--accent-text", "--accent-focus"],
      ["--accent-ink", "--accent"],
      ["--warn-text", "--card"], ["--warn-text", "--warn-soft"], ["--warn-text", "--warn-badge"], ["--warn-text", "--warn-faint"],
      ["--warn-strong", "--card"],
    ];
    for (const [fg, bg] of text) expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    // Controls: 3:1. A switch that is off: its track on the card, its knob on the track.
    expect(contrast("--switch-off", "--card"), "--switch-off on --card").toBeGreaterThanOrEqual(3);
    expect(contrast("--switch-knob", "--switch-off"), "--switch-knob on --switch-off").toBeGreaterThanOrEqual(3);
  });
});
