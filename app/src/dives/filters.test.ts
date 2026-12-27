import { describe, expect, it, vi } from "vitest";
import type { Dive } from "../types";
import type { Column } from "./filters";

vi.stubGlobal("navigator", { language: "en-GB" });
const {
  applyFilters,
  countryCounts,
  diveValue,
  hasFilters,
  hasGps,
  hasNotes,
  newestFirst,
  NEWEST_FIRST,
  nextSort,
  NO_FILTERS,
  OLDEST_FIRST,
  searchIndex,
  sortBy,
} = await import("./filters");

function dive(p: Partial<Dive> & { id: string }): Dive {
  return {
    number: null,
    start: "2025-01-01T10:00:00",
    end: "2025-01-01T10:40:00",
    durationS: 2400,
    maxDepthM: null,
    tempHighC: null,
    tempLowC: null,
    rating: null,
    site: { id: null, name: null, location: null, country: null, lat: null, lon: null },
    hasProfile: false,
    invalid: false,
    notes: null,
    ...p,
  };
}

const dives = [
  dive({ id: "a", number: 1, start: "2024-06-01T09:00:00", maxDepthM: 12, rating: 3, hasProfile: true, site: { id: null, name: "Coral Garden", location: "North Reef", country: "Égypte", lat: -8.5, lon: 115.25 } }),
  // A site with a latitude but no longitude has no GPS position.
  dive({ id: "b", number: 2, start: "2025-03-10T14:00:00", maxDepthM: 30, notes: "Strong current.", site: { id: null, name: "Blue Hole", location: null, country: "Atlantis", lat: 12.5, lon: null } }),
  dive({ id: "c", number: 13, start: "2025-03-11T08:00:00", maxDepthM: 22, rating: 5, hasProfile: true }),
];
const index = searchIndex(dives);
const ids = (ds: Dive[]) => ds.map((d) => d.id);
const filter = (patch: object) => ids(applyFilters(dives, { ...NO_FILTERS, ...patch }, index));

describe("filters", () => {
  it("searches number, site, location and country, ignoring accents", () => {
    expect(filter({ query: "egypte" })).toEqual(["a"]);
    expect(filter({ query: "north coral" })).toEqual(["a"]);
    expect(filter({ query: "13" })).toEqual(["c"]);
    expect(filter({ query: "BLUE" })).toEqual(["b"]);
  });
  it("filters by period (inclusive days)", () => {
    expect(filter({ from: "2025-03-10", to: "2025-03-10" })).toEqual(["b"]);
    expect(filter({ from: "2025-01-01" })).toEqual(["b", "c"]);
  });
  it("filters by country, including dives without one", () => {
    expect(filter({ countries: ["Atlantis", ""] })).toEqual(["b", "c"]);
  });
  it("filters by depth, rating and profile", () => {
    expect(filter({ depthMin: 20 })).toEqual(["b", "c"]);
    expect(filter({ depthMin: 20, depthMax: 25 })).toEqual(["c"]);
    expect(filter({ minRating: 4 })).toEqual(["c"]);
    expect(filter({ withProfile: true })).toEqual(["a", "c"]);
  });
  it("filters by GPS position of the site and by notes", () => {
    expect(filter({ withGps: true })).toEqual(["a"]);
    expect(filter({ withNotes: true })).toEqual(["b"]);
  });
  it("combines the profile, GPS and notes filters", () => {
    expect(filter({ withProfile: true, withGps: true })).toEqual(["a"]);
    expect(filter({ withProfile: true, withNotes: true })).toEqual([]);
    expect(filter({ withGps: true, withNotes: true })).toEqual([]);
  });
  it("counts each of them as a filter set, cleared with the others", () => {
    expect(hasFilters(NO_FILTERS)).toBe(false);
    expect(hasFilters({ ...NO_FILTERS, withProfile: true })).toBe(true);
    expect(hasFilters({ ...NO_FILTERS, withGps: true })).toBe(true);
    expect(hasFilters({ ...NO_FILTERS, withNotes: true })).toBe(true);
    expect(NO_FILTERS.withGps).toBe(false);
    expect(NO_FILTERS.withNotes).toBe(false);
  });
});

describe("marks of the list", () => {
  it("a GPS position needs both the latitude and the longitude of the site", () => {
    expect(dives.map(hasGps)).toEqual([true, false, false]);
    expect(hasGps(dive({ id: "x", site: { id: null, name: null, location: null, country: null, lat: 0, lon: 0 } }))).toBe(true);
  });
  it("notes are there when the dive log gives some", () => {
    expect(dives.map(hasNotes)).toEqual([false, true, false]);
  });
});

describe("sorting by column", () => {
  const site = (name: string | null, country: string | null = null) => ({ id: null, name, location: null, country, lat: null, lon: null });
  const sorted = (ds: Dive[], column: Column, descending: boolean) =>
    ids(sortBy(newestFirst(ds), { column, descending }, diveValue));

  it("sorts by date, both ways", () => {
    expect(ids(sortBy(newestFirst(dives), NEWEST_FIRST, diveValue))).toEqual(["c", "b", "a"]);
    expect(ids(sortBy(newestFirst(dives), OLDEST_FIRST, diveValue))).toEqual(["a", "b", "c"]);
  });
  it("puts a dive without the value last from the largest, first from the smallest", () => {
    const four = [dive({ id: "none" }), ...dives];
    expect(sorted(four, "depth", true)).toEqual(["b", "c", "a", "none"]);
    expect(sorted(four, "depth", false)).toEqual(["none", "a", "c", "b"]);
  });
  it("counts a missing temperature as colder than a dive below zero", () => {
    const cold = [dive({ id: "none" }), dive({ id: "ice", tempLowC: -1 }), dive({ id: "warm", tempHighC: 27 })];
    expect(sorted(cold, "temp", false)).toEqual(["none", "ice", "warm"]);
  });
  it("sorts sites from A to Z, the dives without one first", () => {
    expect(sorted(dives, "site", false)).toEqual(["c", "b", "a"]);
    expect(sorted(dives, "site", true)).toEqual(["a", "b", "c"]);
  });
  it("sorts texts as the language does: accents and case ignored, numbers by value", () => {
    const countries = ["Suisse", "Égypte", "Espagne"].map((c) => dive({ id: c, site: site(null, c) }));
    expect(sorted(countries, "country", false)).toEqual(["Égypte", "Espagne", "Suisse"]);
    const sites = ["Wreck 10", "wreck 2"].map((n) => dive({ id: n, site: site(n) }));
    expect(sorted(sites, "site", false)).toEqual(["wreck 2", "Wreck 10"]);
  });
  it("keeps equal dives newest first, both ways", () => {
    const same = [dive({ id: "old", start: "2024-01-01T10:00:00", maxDepthM: 20 }), dive({ id: "new", maxDepthM: 20 })];
    expect(sorted(same, "depth", true)).toEqual(["new", "old"]);
    expect(sorted(same, "depth", false)).toEqual(["new", "old"]);
  });
  it("starts a text from A to Z and the rest from the largest, and reverses on a second click", () => {
    expect(nextSort(NEWEST_FIRST, "site")).toEqual({ column: "site", descending: false });
    expect(nextSort(NEWEST_FIRST, "country")).toEqual({ column: "country", descending: false });
    expect(nextSort(NEWEST_FIRST, "depth")).toEqual({ column: "depth", descending: true });
    expect(nextSort(NEWEST_FIRST, "date")).toEqual(OLDEST_FIRST);
    expect(nextSort({ column: "site", descending: false }, "site")).toEqual({ column: "site", descending: true });
  });
});

describe("counts", () => {
  it("counts countries", () => {
    expect(countryCounts(dives)).toEqual([["", 1], ["Atlantis", 1], ["Égypte", 1]]);
  });
});
