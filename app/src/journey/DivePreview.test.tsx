// The preview by dive as step 3 opens it: its order and the titles that sort.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it } from "vitest";
import { setLanguage } from "../i18n";
import type { Dive } from "../types";
import type { PreviewRow } from "./clocks";
import { DivePreview, previewValue } from "./DivePreview";
import { sortBy } from "../dives/filters";

beforeEach(() => setLanguage("en"));

const row = (id: string, day: string, photos: number | null): PreviewRow => ({
  dive: {
    id,
    number: null,
    start: `${day}T10:00:00`,
    end: `${day}T10:40:00`,
    durationS: 2400,
    maxDepthM: 18,
    tempHighC: null,
    tempLowC: null,
    rating: null,
    site: { id, name: id, location: null, country: null, lat: null, lon: null },
    hasProfile: true,
    invalid: false,
    notes: null,
  } satisfies Dive,
  photos,
  cameras: 1,
  perPhoto: "",
  warn: photos === 0,
});

const rows = [row("Coral Steps", "2025-06-14", 5), row("Blue Arch", "2025-06-15", 0), row("Sand Patch", "2025-06-16", 9)];

it("opens by date, oldest first, with the titles that sort", () => {
  const html = renderToStaticMarkup(<DivePreview rows={[rows[1], rows[2], rows[0]]} outside={null} />);
  expect([...html.matchAll(/<td class="site-name">(.*?)<\/td>/g)].map((m) => m[1])).toEqual(["Coral Steps", "Blue Arch", "Sand Patch"]);
  const titles = html.match(/<th[ >].*?<\/th>/g) ?? [];
  expect(titles.map((th) => th.includes("<button"))).toEqual([true, true, true, true, false, false]);
  expect(titles.map((th) => th.includes('aria-sort="ascending"'))).toEqual([false, false, true, false, false, false]);
});

it("sorts by photos: the dives without any first from the smallest", () => {
  const order = (descending: boolean) => sortBy(rows, { column: "photos", descending }, previewValue).map((r) => r.photos);
  expect(order(true)).toEqual([9, 5, 0]);
  expect(order(false)).toEqual([0, 5, 9]);
});
