// What the release command (release.mjs) accepts on which branch.
//
// On main: any request, as before. On a correction branch
// release/<major>.<minor>, made from the tag of the latest published stable
// version to fix it while main holds newer work (a beta): only a patch, and
// only while the branch holds that latest stable version, so the corrective
// version is the newest stable one (spec, section 3, "Correction urgente").
//
// Part of Dive Lens, GPL-3.0-or-later.

/** Whether `branch` is a correction branch (release/<major>.<minor>). */
export function isCorrectionBranch(branch) {
  return branch.startsWith("release/");
}

/** Why the command does not run on `branch` at all, or null when it does. */
export function branchProblem(branch) {
  if (branch !== "main" && !isCorrectionBranch(branch)) {
    return "switch to main, or to a correction branch release/<major>.<minor>";
  }
  return null;
}

/**
 * Why the command refuses `request` on `branch`, or null when it accepts it.
 * `from` is the current version; `latestStable` the latest published stable
 * version, without its "v" (needed on a correction branch only).
 */
export function releaseProblem({ branch, request, from, latestStable }) {
  const wrongBranch = branchProblem(branch);
  if (wrongBranch) return wrongBranch;
  if (isCorrectionBranch(branch)) {
    if (request !== "patch") {
      return "on a correction branch, only a patch: npm run release -- patch";
    }
    if (from !== latestStable) {
      return `${branch} holds ${from}, but the latest published stable version is ${latestStable}: a correction from here would not be the newest`;
    }
  }
  if (request === "prerelease" && !from.includes("-")) {
    return `${from} is not a pre-release: give the version, for example 2.1.0-beta.1`;
  }
  if (request === from) {
    return `the version is already ${from}`;
  }
  return null;
}
