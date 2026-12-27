// Dive list, step 2 of the journey on either path: several dives can be
// ticked (catalog path, mode "multi") or one is chosen (selection path, mode
// "single", radio buttons, a first row "No dive — location only", kept when
// no dive is listed). The focused row (shown in the detail card, moved with the arrow keys) is not
// the chosen dive: browsing never changes what gets written.

import { Fragment, useEffect, useRef, type ReactNode } from "react";
import { formatDepth, formatDuration, formatMonth, formatRowDate, formatTemp, monthKey, siteName } from "../ui/format";
import { hasGps, hasNotes, type Sort } from "./filters";
import { SortTitle } from "./SortTitle";
import { t } from "../i18n";
import type { Capabilities, Dive, Units } from "../types";
import { Icon } from "../ui/Icon";
import { Stars } from "../ui/Stars";

interface Props {
  dives: Dive[];
  mode: "multi" | "single";
  /** Sorted by date, the dives are grouped by month. */
  sort: Sort;
  onSort: (s: Sort) => void;
  focusedId: string | null;
  onFocus: (id: string) => void;
  selected?: Set<string>;
  onToggle?: (id: string) => void;
  onToggleAll?: () => void;
  /** Single mode: the chosen dive. */
  chosenId?: string | null;
  /** A dive to point out with a badge (e.g. it covers the Lightroom selection), and why, under its row. */
  mark?: { id: string; label: string; note?: string | null } | null;
  onChoose?: (id: string) => void;
  /** Single mode: a first row to choose no dive at all. */
  noDive?: { chosen: boolean; label: string; hint: string; onChoose: () => void } | null;
  /** Shown under the rows when no dive is listed. */
  empty?: ReactNode;
  capabilities: Capabilities;
  units: Units;
  /** Name of the dive application the dives come from. */
  source: string;
}

export function DiveList({ dives, mode, sort, onSort, focusedId, onFocus, selected, onToggle, onToggleAll, chosenId, onChoose, mark, noDive, empty, capabilities, units, source }: Props) {
  const multi = mode === "multi";
  const bodyRef = useRef<HTMLTableSectionElement>(null);

  useEffect(() => {
    if (!focusedId) return;
    bodyRef.current
      ?.querySelector(`[data-id="${CSS.escape(focusedId)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [focusedId]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const { tagName } = e.target as HTMLElement;
    if (tagName === "INPUT") return;
    const i = dives.findIndex((d) => d.id === focusedId);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = dives[Math.min(dives.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))];
      if (next) onFocus(next.id);
    } else if (e.key === " " && focusedId && tagName !== "BUTTON") {
      e.preventDefault();
      if (multi) onToggle?.(focusedId);
      else onChoose?.(focusedId);
    }
  };

  const shownSelected = multi && selected ? dives.filter((d) => selected.has(d.id)).length : 0;
  const allChecked = dives.length > 0 && shownSelected === dives.length;
  const someChecked = shownSelected > 0 && !allChecked;
  // The notes column is always there: every dive application gives notes.
  const columns =
    9 + (capabilities.temperature ? 1 : 0) + (capabilities.rating ? 1 : 0) + (capabilities.profile ? 1 : 0) + (capabilities.gps ? 1 : 0);

  let lastMonth = "";
  return (
    <div className="card list-card" data-tour="dives" tabIndex={0} onKeyDown={onKeyDown}>
      <table className="tbl">
        <thead>
          <tr>
            {!multi && (
              <th className="col-check">
                <span className="sr-only">{t("list.choice")}</span>
              </th>
            )}
            {multi && (
              <th className="col-check">
                <input
                  type="checkbox"
                  aria-label={t("list.selectAll")}
                  checked={allChecked}
                  ref={(el) => {
                    if (el) el.indeterminate = someChecked;
                  }}
                  onChange={onToggleAll}
                />
              </th>
            )}
            <SortTitle column="number" sort={sort} onSort={onSort} className="num">{t("col.number")}</SortTitle>
            <SortTitle column="date" sort={sort} onSort={onSort}>{t("col.date")}</SortTitle>
            <SortTitle column="site" sort={sort} onSort={onSort}>{t("col.site")}</SortTitle>
            <SortTitle column="country" sort={sort} onSort={onSort}>{t("col.country")}</SortTitle>
            <SortTitle column="duration" sort={sort} onSort={onSort} className="num">{t("col.duration")}</SortTitle>
            <SortTitle column="depth" sort={sort} onSort={onSort} className="num">{t("col.depth")}</SortTitle>
            {capabilities.temperature && <SortTitle column="temp" sort={sort} onSort={onSort} className="num">{t("col.temp")}</SortTitle>}
            {capabilities.rating && <SortTitle column="rating" sort={sort} onSort={onSort}>{t("col.rating")}</SortTitle>}
            {capabilities.profile && <th>{t("col.profile")}</th>}
            {capabilities.gps && <th>{t("col.gps")}</th>}
            <th>{t("col.notes")}</th>
          </tr>
        </thead>
        <tbody ref={bodyRef}>
          {!multi && noDive && (
            <tr className={`no-dive ${noDive.chosen ? "sel" : ""}`} data-tour="noDive" onClick={noDive.onChoose}>
              <td className="col-check">
                <input type="radio" name="dive-choice" checked={noDive.chosen} onChange={noDive.onChoose} aria-label={noDive.label} />
              </td>
              <td colSpan={columns - 1}>
                <span className="site-name">{noDive.label}</span>
                <span className="muted"> · {noDive.hint}</span>
              </td>
            </tr>
          )}
          {dives.map((d) => {
            const month = monthKey(d.start);
            const header = sort.column === "date" && month !== lastMonth;
            lastMonth = month;
            const isSelected = multi ? !!selected?.has(d.id) : d.id === chosenId;
            const cls = [d.id === focusedId ? "foc" : "", isSelected ? "sel" : ""].join(" ");
            return (
              <Fragment key={d.id}>
                {header && (
                  <tr className="grp">
                    <td colSpan={columns}>{formatMonth(d.start)}</td>
                  </tr>
                )}
                <tr
                  className={cls}
                  data-id={d.id}
                  onClick={() => {
                    onFocus(d.id);
                    if (!multi) onChoose?.(d.id);
                  }}
                  aria-selected={d.id === focusedId}
                >
                  {!multi && (
                    <td className="col-check">
                      <input
                        type="radio"
                        name="dive-choice"
                        checked={isSelected}
                        onChange={() => onChoose?.(d.id)}
                        aria-label={t("list.choose", { n: d.number ?? "" })}
                      />
                    </td>
                  )}
                  {multi && (
                    <td className="col-check" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggle?.(d.id)}
                        aria-label={t("list.select", { n: d.number ?? "" })}
                      />
                    </td>
                  )}
                  <td className="num">{d.number ?? ""}</td>
                  <td>{formatRowDate(d.start)}</td>
                  <td className="site-cell">
                    <span className="site-name">{siteName(d.site)}</span>
                    {d.site.location && <span className="muted"> · {d.site.location}</span>}
                    {d.invalid && (
                      <span className="badge badge-invalid" title={t("list.invalidHint", { source })}>
                        {t("list.invalid")}
                      </span>
                    )}
                    {mark?.id === d.id && <span className="badge">{mark.label}</span>}
                  </td>
                  <td>{d.site.country ?? ""}</td>
                  <td className="num">{formatDuration(d.durationS)}</td>
                  <td className="num">{formatDepth(d.maxDepthM, units)}</td>
                  {capabilities.temperature && <td className="num">{formatTemp(d.tempLowC ?? d.tempHighC, units)}</td>}
                  {capabilities.rating && (
                    <td>
                      <Stars rating={d.rating} />
                    </td>
                  )}
                  {capabilities.profile && (
                    <td>
                      {d.hasProfile && <Icon name="curve" className="accent" label={t("list.hasProfile")} />}
                    </td>
                  )}
                  {capabilities.gps && (
                    <td>
                      {hasGps(d) && <Icon name="pin" className="accent" label={t("list.hasGps")} />}
                    </td>
                  )}
                  <td>
                    {hasNotes(d) && <Icon name="note" className="accent" label={t("list.hasNotes")} />}
                  </td>
                </tr>
                {mark?.id === d.id && mark.note && (
                  <tr className="mark-note">
                    <td colSpan={columns}>
                      <span className="mark-note-text">
                        <Icon name="info" size={14} />
                        <span>{mark.note}</span>
                      </span>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      {dives.length === 0 && empty && <div className="list-empty list-empty-under">{empty}</div>}
    </div>
  );
}
