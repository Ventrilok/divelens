// The water over the dive profile follows the theme (spec F2, "Appearance"):
// a gradient from the surface to the bottom, its colours read from the
// stylesheet (the same colour twice in dark, the logo's teal to its lens
// blue in light).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.stubGlobal("navigator", { language: "en-GB" });
const { ProfileChart } = await import("./ProfileChart");

const samples = [
  { time_s: 0, depth_m: 0, temp_c: null },
  { time_s: 600, depth_m: 18, temp_c: 14 },
  { time_s: 1200, depth_m: 0, temp_c: null },
];
const metric = { depth: "m", temp: "c" } as const;

describe("the dive profile's water", () => {
  it("fills the water with a gradient from the surface down", () => {
    const html = renderToStaticMarkup(<ProfileChart samples={samples} units={metric} />);
    const id = html.match(/<linearGradient id="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`class="profile-area" fill="url(#${id})"`);
    expect(html).toMatch(/stop-color:var\(--water-top\)/);
    expect(html).toMatch(/stop-color:var\(--water-bottom\)/);
  });
  it("gives each chart its own gradient", () => {
    const two = renderToStaticMarkup(
      <>
        <ProfileChart samples={samples} units={metric} />
        <ProfileChart samples={samples} units={metric} />
      </>,
    );
    const ids = [...two.matchAll(/<linearGradient id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(2);
    expect(ids[0]).not.toBe(ids[1]);
  });
});
