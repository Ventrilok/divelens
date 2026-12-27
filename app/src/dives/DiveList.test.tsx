// The dive list's column titles: which ones sort, and what a screen reader is told.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Dive } from "../types";

vi.stubGlobal("navigator", { language: "en-GB" });
const { DiveList } = await import("./DiveList");

const dive: Dive = {
  id: "a",
  number: 101,
  start: "2025-06-14T10:00:00",
  end: "2025-06-14T10:40:00",
  durationS: 2400,
  maxDepthM: 18,
  tempHighC: null,
  tempLowC: null,
  rating: null,
  site: { id: null, name: "Blue Hole", location: null, country: null, lat: null, lon: null },
  hasProfile: false,
  invalid: false,
  notes: null,
};

const html = (column: "date" | "depth", descending = true) =>
  renderToStaticMarkup(
    <DiveList
      dives={[dive]}
      mode="single"
      sort={{ column, descending }}
      onSort={() => {}}
      focusedId={null}
      onFocus={() => {}}
      noDive={{ chosen: false, label: "No dive — location only", hint: "", onChoose: () => {} }}
      capabilities={{ temperature: true, rating: true, gps: true, profile: true }}
      units={{ depth: "m", temp: "c" }}
      source="MacDive"
    />,
  );
const titles = (page: string) => page.match(/<th[ >].*?<\/th>/g) ?? [];
const title = (page: string, text: string) => titles(page).find((th) => th.includes(text)) ?? "";

describe("the dive list's titles", () => {
  it("shows and announces the order on the sorted column only", () => {
    const page = html("date");
    expect(titles(page).filter((th) => th.includes("aria-sort"))).toEqual([title(page, "Date")]);
    expect(title(page, "Date")).toContain('aria-sort="descending"');
    expect(title(page, "Date")).toContain("▼");
    expect(page).not.toContain("▲");
    const reversed = title(html("depth", false), "Max depth");
    expect(reversed).toContain('aria-sort="ascending"');
    expect(reversed).toContain("▲");
  });
  it("sorts by every column but the icons", () => {
    const page = html("date");
    for (const text of ["No.", "Date", "Site", "Country", "Duration", "Max depth", "Temp.", "Rating"]) {
      expect(title(page, text)).toContain('<button type="button"');
    }
    for (const text of ["Profile", "GPS", "Notes"]) expect(title(page, text)).not.toContain("<button");
  });
  it("groups by month only when sorted by date", () => {
    expect(html("date")).toContain("June 2025");
    expect(html("depth")).not.toContain("June 2025");
  });
  it("keeps the choice of no dive as the first row", () => {
    for (const page of [html("date"), html("depth", false)]) {
      expect(page.match(/<tbody><tr.*?<\/tr>/)?.[0]).toContain("No dive — location only");
    }
  });
});
