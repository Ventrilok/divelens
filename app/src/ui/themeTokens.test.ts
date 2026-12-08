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
});
