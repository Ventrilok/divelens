// Which version request the release command accepts on which branch
// (release-rules.mjs).
//
// Part of Dive Lens, GPL-3.0-or-later.

import { describe, expect, it } from "vitest";
import { branchProblem, isCorrectionBranch, releaseProblem } from "./release-rules.mjs";

const ok = (o) => expect(releaseProblem(o)).toBeNull();
const refused = (o, part) => expect(releaseProblem(o)).toContain(part);

describe("releaseProblem", () => {
  it("keeps main as before", () => {
    ok({ branch: "main", request: "patch", from: "2.3.0", latestStable: null });
    ok({ branch: "main", request: "2.4.0-beta.1", from: "2.3.0", latestStable: null });
    ok({ branch: "main", request: "prerelease", from: "2.4.0-beta.1", latestStable: null });
    refused({ branch: "main", request: "prerelease", from: "2.3.0", latestStable: null }, "is not a pre-release");
    refused({ branch: "main", request: "2.3.0", from: "2.3.0", latestStable: null }, "the version is already 2.3.0");
  });

  it("accepts a patch on a correction branch holding the latest stable", () => {
    ok({ branch: "release/2.3", request: "patch", from: "2.3.0", latestStable: "2.3.0" });
    ok({ branch: "release/2.3", request: "patch", from: "2.3.1", latestStable: "2.3.1" });
  });

  it("refuses anything but a patch on a correction branch", () => {
    for (const request of ["minor", "major", "prerelease", "2.3.1"]) {
      refused({ branch: "release/2.3", request, from: "2.3.0", latestStable: "2.3.0" }, "only a patch");
    }
  });

  it("refuses a correction branch behind the latest stable", () => {
    refused(
      { branch: "release/2.3", request: "patch", from: "2.3.1", latestStable: "2.4.0" },
      "the latest published stable version is 2.4.0",
    );
  });

  it("refuses any other branch", () => {
    refused({ branch: "feat/x", request: "patch", from: "2.3.0", latestStable: null }, "switch to main");
  });
});

describe("isCorrectionBranch", () => {
  it("tells correction branches apart", () => {
    expect(isCorrectionBranch("release/2.3")).toBe(true);
    expect(isCorrectionBranch("main")).toBe(false);
    expect(isCorrectionBranch("build/release-2.3.1")).toBe(false);
  });
});

describe("branchProblem", () => {
  it("refuses only branches the command does not run on", () => {
    expect(branchProblem("main")).toBeNull();
    expect(branchProblem("release/2.3")).toBeNull();
    expect(branchProblem("feat/x")).toContain("switch to main");
  });
});
