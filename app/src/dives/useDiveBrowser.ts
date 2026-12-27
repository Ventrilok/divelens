// The dive list's wiring, at step 2 of the journey on either path: filters,
// sort, and the focused dive that follows the visible list.

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { applyFilters, diveValue, newestFirst, NEWEST_FIRST, NO_FILTERS, searchIndex, sortBy, type Filters, type Sort } from "./filters";
import type { Dive } from "../types";

export function useDiveBrowser(dives: Dive[]) {
  const [focusedId, setFocusedId] = useState<string | null>(null);
  // Not remembered: each visit to the step opens newest first.
  const [sort, setSort] = useState<Sort>(NEWEST_FIRST);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);

  // Typing stays fluid: the list catches up with the filters just after.
  const deferredFilters = useDeferredValue(filters);
  const index = useMemo(() => searchIndex(dives), [dives]);
  const ordered = useMemo(() => newestFirst(dives), [dives]);
  const shown = useMemo(
    () => sortBy(applyFilters(ordered, deferredFilters, index), sort, diveValue),
    [ordered, deferredFilters, index, sort],
  );

  // Keep the detail on a visible dive.
  useEffect(() => {
    if (!shown.some((d) => d.id === focusedId)) setFocusedId(shown[0]?.id ?? null);
  }, [shown, focusedId]);

  const focused = dives.find((d) => d.id === focusedId) ?? null;
  return { filters, setFilters, sort, setSort, shown, focusedId, setFocusedId, focused };
}
