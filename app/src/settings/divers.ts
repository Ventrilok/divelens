// Whose dives a dive log shows, as Settings tells it (spec F2).

import type { DiveLog } from "../types";

/** The "Diver" row: none without divers, the only one's name, or a list; `chosen` null: one must be chosen. */
export type DiverRow =
  | { kind: "none" }
  | { kind: "name"; name: string }
  | { kind: "list"; names: string[]; chosen: string | null };

export function diverRow(log: DiveLog): DiverRow {
  if (log.divers.length === 0) return { kind: "none" };
  if (log.divers.length === 1) return { kind: "name", name: log.divers[0].name };
  return { kind: "list", names: log.divers.map((d) => d.name), chosen: log.diver };
}

/** The dives Settings counts: those shown; every dive of the log while a diver must be chosen, as none is shown then. */
export const divesInLog = (log: DiveLog): number => (log.chooseDiver ? log.totalDives : log.dives.length);
