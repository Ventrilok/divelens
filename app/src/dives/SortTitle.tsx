// A column title that sorts its list: a button, with an arrow on the sorted column.

import type { ReactNode } from "react";
import { nextSort, type Column, type Sort } from "./filters";

export function SortTitle({ column, sort, onSort, className, children }: {
  column: Column;
  sort: Sort;
  onSort: (s: Sort) => void;
  className?: string;
  children: ReactNode;
}) {
  const sorted = sort.column === column;
  return (
    <th className={className} aria-sort={sorted ? (sort.descending ? "descending" : "ascending") : undefined}>
      <button type="button" className="sort-title" onClick={() => onSort(nextSort(sort, column))}>
        {children}
        {sorted && <span className="sort-arrow" aria-hidden="true">{sort.descending ? "▼" : "▲"}</span>}
      </button>
    </th>
  );
}
