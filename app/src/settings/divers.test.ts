import { describe, expect, it } from "vitest";
import { diverRow, divesInLog } from "./divers";
import type { Dive, Diver, DiveLog } from "../types";

// Fictional divers.
const ada: Diver = { name: "Ada Coral", dives: 12 };
const max: Diver = { name: "Max Lagoon", dives: 3 };

/** A log of 20 dives, of which 14 are shown: its divers, the one in service, and whether one must be chosen. */
const logOf = (divers: Diver[], diver: string | null, chooseDiver = false): DiveLog =>
  ({
    divers,
    diver,
    chooseDiver,
    totalDives: 20,
    dives: chooseDiver ? [] : Array.from<Dive>({ length: 14 }),
  }) as unknown as DiveLog;

describe("the Diver row of Settings", () => {
  it("is absent when the log has no diver", () => {
    expect(diverRow(logOf([], null))).toEqual({ kind: "none" });
  });

  it("gives the name alone when there is only one", () => {
    expect(diverRow(logOf([ada], "Ada Coral"))).toEqual({ kind: "name", name: "Ada Coral" });
  });

  it("lists several, with the one in service", () => {
    expect(diverRow(logOf([ada, max], "Max Lagoon"))).toEqual({
      kind: "list",
      names: ["Ada Coral", "Max Lagoon"],
      chosen: "Max Lagoon",
    });
  });

  it("has nobody chosen while one must be", () => {
    expect(diverRow(logOf([ada, max], null, true))).toEqual({
      kind: "list",
      names: ["Ada Coral", "Max Lagoon"],
      chosen: null,
    });
  });
});

describe("the dives counted in Settings", () => {
  it("are those shown", () => {
    expect(divesInLog(logOf([ada, max], "Ada Coral"))).toBe(14);
    expect(divesInLog(logOf([], null))).toBe(14);
  });

  it("are every dive of the log while a diver must be chosen", () => {
    expect(divesInLog(logOf([ada, max], null, true))).toBe(20);
  });
});
