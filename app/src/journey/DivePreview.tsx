// The preview by dive of step 3 (spec F5), the same on either path: one row
// per dive with its photos, its cameras and what its photos get per photo,
// then the block about the photos outside the dives. The texts come from
// clocks.ts. Beyond 10 dives, or when the window is too low for them, the
// rows scroll on their own under their headings (App.css, .clocks-preview).

import { useState } from "react";
import { diveValue, OLDEST_FIRST, sortBy, type Column } from "../dives/filters";
import { SortTitle } from "../dives/SortTitle";
import { formatInt, t, tn } from "../i18n";
import { DASH, formatRowSpan, siteName } from "../ui/format";
import type { OutsideBlock, PreviewRow } from "./clocks";

/** What a row is sorted on: its photos, else its dive's value. */
export const previewValue = (r: PreviewRow, column: Column) => (column === "photos" ? r.photos : diveValue(r.dive, column));

/** `rows` come oldest first: equal ones keep that order. */
export function DivePreview({ rows, outside }: { rows: PreviewRow[]; outside: OutsideBlock | null }) {
  const [sort, setSort] = useState(OLDEST_FIRST);
  return (
    <div className="clocks-preview">
      <section className="card coll-table" aria-labelledby="h-dives">
        <h2 id="h-dives">{t("coll.byDive")}</h2>
        <div className="coll-table-scroll" data-tour="preview">
          <table className="tbl">
            <thead>
              <tr>
                <SortTitle column="number" sort={sort} onSort={setSort} className="num">{t("col.number")}</SortTitle>
                <SortTitle column="site" sort={sort} onSort={setSort}>{t("col.site")}</SortTitle>
                <SortTitle column="date" sort={sort} onSort={setSort}>{t("coll.col.dive")}</SortTitle>
                <SortTitle column="photos" sort={sort} onSort={setSort} className="ctr">{t("coll.col.photos")}</SortTitle>
                <th>{t("coll.col.cameras")}</th>
                <th>{t("coll.col.perPhoto")}</th>
              </tr>
            </thead>
            <tbody>
              {sortBy(rows, sort, previewValue).map((r) => (
                <tr key={r.dive.id} className={r.warn ? "row-warn" : ""}>
                  <td className="num">{r.dive.number ?? DASH}</td>
                  <td className="site-name">{siteName(r.dive.site)}</td>
                  <td>{formatRowSpan(r.dive.start, r.dive.end)}</td>
                  <td className={`ctr strong ${r.warn ? "warn" : ""}`}>
                    {r.photos !== null ? formatInt(r.photos) : "…"}
                  </td>
                  <td className="muted">{r.cameras > 0 ? tn("coll.cameras", r.cameras) : DASH}</td>
                  <td className={r.warn ? "warn" : ""}>{r.perPhoto}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {outside && (
          <div className="clocks-outside">
            <span className="clocks-outside-title">{outside.title}</span>
            {outside.lines.map((line, i) => (
              <span key={i} className="muted small">
                {line}
              </span>
            ))}
            {outside.cameras && <span className="muted small">{outside.cameras}</span>}
            {outside.how && <span className="small clocks-outside-how">{outside.how}</span>}
          </div>
        )}
      </section>
    </div>
  );
}
