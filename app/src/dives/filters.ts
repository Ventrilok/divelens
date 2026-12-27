// Dive list filters and sorting (pure functions, no UI).

import { fold, names } from "../ui/format";
import type { Dive } from "../types";

export interface Filters {
  query: string;
  /** "YYYY-MM-DD", inclusive. */
  from: string;
  to: string;
  /** Selected countries; "" stands for dives without a country. */
  countries: string[];
  /** Metres. */
  depthMin: number | null;
  depthMax: number | null;
  minRating: number | null;
  withProfile: boolean;
  /** Only dives whose site has a GPS position. */
  withGps: boolean;
  /** Only dives with notes. */
  withNotes: boolean;
}

export const NO_FILTERS: Filters = {
  query: "",
  from: "",
  to: "",
  countries: [],
  depthMin: null,
  depthMax: null,
  minRating: null,
  withProfile: false,
  withGps: false,
  withNotes: false,
};

export function hasFilters(f: Filters): boolean {
  return (
    f.query.trim() !== "" ||
    f.from !== "" ||
    f.to !== "" ||
    f.countries.length > 0 ||
    f.depthMin !== null ||
    f.depthMax !== null ||
    f.minRating !== null ||
    f.withProfile ||
    f.withGps ||
    f.withNotes
  );
}

/** The dive's site has a GPS position: its latitude and its longitude, as the detail card shows it. */
export function hasGps(d: Dive): boolean {
  return d.site.lat !== null && d.site.lon !== null;
}

/** The dive has notes (the readers give none for blank notes). */
export function hasNotes(d: Dive): boolean {
  return !!d.notes;
}

/** Pre-computed search text per dive (number, site, location, country). */
export function searchIndex(dives: Dive[]): Map<string, string> {
  return new Map(
    dives.map((d) => [
      d.id,
      fold([d.number ?? "", d.site.name ?? "", d.site.location ?? "", d.site.country ?? ""].join(" ")),
    ]),
  );
}

export function applyFilters(dives: Dive[], f: Filters, index: Map<string, string>): Dive[] {
  const words = fold(f.query).split(/\s+/).filter(Boolean);
  const countries = new Set(f.countries);
  return dives.filter((d) => {
    if (words.length) {
      const text = index.get(d.id) ?? "";
      if (!words.every((w) => text.includes(w))) return false;
    }
    const day = d.start.slice(0, 10);
    if (f.from && day < f.from) return false;
    if (f.to && day > f.to) return false;
    if (countries.size && !countries.has(d.site.country ?? "")) return false;
    if (f.depthMin !== null && (d.maxDepthM === null || d.maxDepthM < f.depthMin)) return false;
    if (f.depthMax !== null && (d.maxDepthM === null || d.maxDepthM > f.depthMax)) return false;
    if (f.minRating !== null && (d.rating ?? 0) < f.minRating) return false;
    if (f.withProfile && !d.hasProfile) return false;
    if (f.withGps && !hasGps(d)) return false;
    if (f.withNotes && !hasNotes(d)) return false;
    return true;
  });
}

export type Column = "number" | "date" | "site" | "country" | "duration" | "depth" | "temp" | "rating" | "photos";

export interface Sort {
  column: Column;
  descending: boolean;
}

export const NEWEST_FIRST: Sort = { column: "date", descending: true };
export const OLDEST_FIRST: Sort = { column: "date", descending: false };

/** The order after a click on a column's title: reversed when it is the sorted one; else texts from A to Z, the rest from the largest. */
export function nextSort(sort: Sort, column: Column): Sort {
  if (sort.column === column) return { column, descending: !sort.descending };
  return { column, descending: column !== "site" && column !== "country" };
}

type Value = string | number | null;

/** A missing value counts as the smallest. */
function compare(a: Value, b: Value): number {
  if (a === null || b === null) return Number(a !== null) - Number(b !== null);
  return typeof a === "number" && typeof b === "number" ? a - b : names.compare(String(a), String(b));
}

/** `rows` sorted by a column; equal ones keep the order given, in both directions. */
export function sortBy<T>(rows: T[], { column, descending }: Sort, value: (row: T, column: Column) => Value): T[] {
  return [...rows].sort((a, b) => (descending ? -1 : 1) * compare(value(a, column), value(b, column)));
}

/** What a dive is sorted on, as its row shows it. */
export function diveValue(d: Dive, column: Column): Value {
  switch (column) {
    case "number":
      return d.number;
    case "date":
      return d.start;
    case "site":
      return d.site.name;
    case "country":
      return d.site.country;
    case "duration":
      return d.durationS;
    case "depth":
      return d.maxDepthM;
    case "temp":
      return d.tempLowC ?? d.tempHighC;
    case "rating":
      return d.rating || null;
    case "photos":
      return null;
  }
}

/** The dive list's default order; dives starting together go by number. */
export function newestFirst(dives: Dive[]): Dive[] {
  return sortBy(sortBy(dives, { column: "number", descending: true }, diveValue), NEWEST_FIRST, diveValue);
}

/** Countries with their dive count, most frequent first ("" = no country). */
export function countryCounts(dives: Dive[]): [string, number][] {
  const m = new Map<string, number>();
  for (const d of dives) {
    const c = d.site.country ?? "";
    m.set(c, (m.get(c) ?? 0) + 1);
  }
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
