# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Dive Lens links underwater photos in Adobe Lightroom Classic with dive-log data. Two parts ship together: a Lightroom plug-in (Lua) and a desktop app (Rust + Tauri 2, React + TypeScript front end). The app is the only user interface; in the released package it sits inside the plug-in folder.

- GitHub issues are the single source of truth for what to build. The owner's private project board "Dive Lens" (https://github.com/users/Ventrilok/projects/5) orders them: Status Ideas / Backlog / Ready / In progress / In review / Done, Horizon Now / Next / Later. An `epic` issue groups its stories as native sub-issues; each dive application is its own epic.
- Write a design straight into the epic (intent, shared choices, options ruled out and why) and its stories (what the diver sees, acceptance criteria). Commit no spec or plan file, even when a skill asks for one. A later decision is written into the issue's description, not only in a comment.
- Anything a diver would notice (a screen, a text, a behaviour, what gets written on photos or in Lightroom) is a product decision: check the issue, and flag what it does not decide.
- `docs/architecture.md` describes the system as built and the decisions that still constrain it. Update it when a story changes one of them.
- `docs/archive/` holds the former French spec and dated designs: history only, never updated.
- `docs/user/` is the user guide, in English, French and German.
- `docs/` is also the source of the website https://divelens.querton.com (`docs/architecture.md`, "Website").

## Issues

- Titles: "<Area>: what the diver gets" (`Clocks: …`, `Guide: …`).
- A story (a change a diver notices) uses `.github/ISSUE_TEMPLATE/user_story.md`: As a / I want / So that, then Given/When/Then and the Definition of Done. A bug uses the bug report's headings with a "Decision" in Given/When/Then; a technical task uses Problem / Decision / Verification; an epic uses What you would like / Why it would help / Design.
- An issue opened with `gh issue create` skips the forms: write its body with the template's headings, in the same order, and add its label (`enhancement`, `bug`, `documentation` or `epic`).
- Issues are public: no secret, no personal data, no real dive-log values.

## Language

Everything in the repository is written in English: code, comments, commit messages, issues, pull requests and documentation, except the user guide's French and German versions and the archive.

## Simplicity

- Solve the problem that exists. Never propose, plan or build for a theoretical problem, or for one that has not actually happened: no "just in case" handling, option, setting, abstraction or compatibility layer. The only risk worth raising before it happens is one that would damage a Lightroom catalog, a dive log or a user's settings.
- An example used to justify a rule or a change comes from the data, the code or a user's report. Never invent one.
- KISS: choose the simplest solution that solves the problem. No clever trick that makes the code harder to read. A rare case gets the simplest correct handling, not a feature.
- DRY: logic that exists twice goes in one place, so a change happens once. Look for an existing function before writing a new one. Code that only looks alike but changes for different reasons stays separate.
- YAGNI: build only what the current task requires. An abstraction comes with its second real use, not before.
- The same holds for plans, reviews and answers: no list of hypothetical risks, no optional extras.

## Before planning

Before proposing a plan or an order of work, check the current state: the git log of `main`, open pull requests, recently closed issues and the board. Never plan work that is already done or in progress, and say so when an issue or `docs/architecture.md` looks outdated compared with the code.

## Public repository

Git history is public and permanent. Never commit, or paste in a pull request or issue: a real dive log or values copied from one (dates, sites, positions, names), `verify_log` output, the log files `DiveLens.log` and `DiveLens App.log`, an exported settings file, keys or credentials. Test data is fictional. When something only shows with a real log, describe it in words. The logs can be read locally: `~/Library/Logs/Adobe/Lightroom/LrClassicLogs/` on macOS, `%LOCALAPPDATA%\Adobe\Lightroom\Logs\LrClassicLogs\` on Windows.

## Commands

Setup: `git submodule update --init` (the core does not build without libdivecomputer), then from `app/`: `npm ci` and `npm run build`. The app crate embeds `app/dist`: its Rust lint and tests fail without it.

From the repository root:

- Format: `cargo fmt --all --check` (`cargo fmt --all` fixes)
- Core lint: `cargo clippy -p divelens-core -p libdivecomputer-sys --all-targets -- -D warnings`
- Core tests: `cargo test -p divelens-core [test name]`
- App lint: `cargo clippy -p divelens --all-targets -- -D warnings`
- App and plug-in tests: `cargo test -p divelens [test name]`; one file of `app/src-tauri/tests/`: `--test plugin_collections`
- Read a real log locally: `cargo run --release -p divelens-core --example verify_log -- [--app <application>] <log> [dive number]` (its output is personal data)

From `app/`:

- Front-end tests: `npm test`; one file: `npx vitest run src/journey/rules.test.ts`, with `-t "<name>"` for one case
- Type check and build: `npm run build`
- Dev window: `npm run tauri dev` (connects to Lightroom by itself)
- Build the app Lightroom launches in development: `npm run tauri build -- --bundles app` (macOS), `npm run tauri build -- --no-bundle` (Windows)

Website, from the repository root:

- Preview on http://localhost:4000 (needs Docker, restart it after a change of `_config.yml`): `docker run --rm -p 4000:4000 -v "$PWD/docs":/srv -v /tmp/divelens-site:/site -w /srv -e BUNDLE_PATH=/site/gems -e JEKYLL_ENV=production ruby:3.3 sh -c "bundle install && bundle exec jekyll serve --host 0.0.0.0 -d /site/html"`
- Check the pages it built: `node docs/check-site.mjs /tmp/divelens-site/html`

## Checks before committing

CI runs every check on macOS and Windows for each push to a pull request, except when only documentation changed (`docs/`, Markdown files, `LICENSE`). Run the checks for what changed and fix failures; never skip, disable or loosen a test.

- Always: the format check.
- `core/` or `libdivecomputer-sys/`: core lint and core tests; the app checks too when what the core exposes to the app changed.
- App, front end or plug-in: `npm test`, `npm run build`, app lint, app tests.
- Website: build it and run `docs/check-site.mjs`; its own workflow does the same on a pull request that touches `docs/`.

## Architecture

- One Cargo workspace, one `target/`: `core/` (common dive format, readers, per-photo computations; no Tauri), `libdivecomputer-sys/` (builds the C decoder; parsing only), `app/src-tauri/` (crate `divelens`). Front end in `app/src`, plug-in in `plugin/DiveLens.lrdevplugin/` (plain Lua, no build step), installers in `packaging/`.
- Dive applications (MacDive, Subsurface, BlueDive): each has a reader (`core/src/<application>.rs`, implements `DiveSource`) and a description (`core/src/<application>/app.rs`, registered in `ALL` in `core/src/apps.rs`). Settings, the file chooser and the dive-log error screen are built from the descriptions. `core/src/conformance.rs` runs the same tests on every registered application, against a fictional reference log. To add one, follow `docs/contributing/reference-log.md`, starting from the example reader `core/src/skeleton.rs`.
- Readers give wall-clock times exactly as the log holds them (never converted with the computer's time zone; BlueDive's are read with the time zone it keeps for each dive, and dives without one are left out), metric units, stable ids, profiles sorted by time, and open the log read-only without creating any file next to it (SQLite through `crate::sqlite::open_read_only`).
- MacDive profiles come from `ZRAWDATA` decoded by libdivecomputer (Shearwater data is decompressed first). `ZSAMPLES` is proprietary and not used. A `ZSAMPLES_JSON` column seen in some test databases was added by an external tool (DiverCity), not by MacDive: never rely on it.
- Link app ↔ plug-in: the plug-in listens on two local sockets (one per direction) and writes their ports and a token to `lightroom-link.json` in the app's settings folder; the app connects, says hello with the token, and receives the live selection. One JSON object per line. Plug-in side `Link.lua`, app side `app/src-tauri/src/lightroom.rs`.
- Catalog writes happen only when the user clicks Apply: two writes in a row, under the one Undo name "Dive Lens", with GPS and altitude in the second and nothing sent or yielded in between. Lightroom does not undo a GPS position or altitude written in the same write as a location text field. The first time, the collection set is created in a separate write before them: a set created inside a write cannot be used until that write ends.
- The plug-in has no screen of its own: menus that open the app, a section in Lightroom's Plug-in Manager (link state, buttons), and an error message when the app cannot be launched. Its pure-Lua parts run under Lua 5.1 in `app/src-tauri/tests/` (`plugin_*.rs`, one file per area, and `apply_contract.rs`); the rest is checked by hand in Lightroom (`docs/contributing/lightroom-checks.md`, before a release that touches the plug-in or the catalog writes).
- In development, the plug-in's menus launch the release build of the repository: `target/release/bundle/macos/Dive Lens.app` or `target/release/divelens.exe`.
- Front end ↔ Rust: the app's own commands are called only from `app/src/api.ts`. The Tauri dialog and opener plug-ins are imported directly where needed.
- Front-end tests run at UTC+14 on purpose, to catch any time-zone shift of dive times.

## Visible text

Every visible text exists in English, French and German. The places: `app/src/i18n/en.ts`, `fr.ts` and `de.ts` (English defines the keys); the plug-in's `LOC` strings, `TranslatedStrings_fr.txt` and `TranslatedStrings_de.txt`; each application's description in `core/`; the installers (`packaging/macos/resources/*.lproj`, the `[Messages]` section of `packaging/windows/divelens.iss`); the user guide in `docs/user/`; the website (`docs/_data/en.yml`, `fr.yml` and `de.yml`, and the title and description in each page's front matter).

Visible text says "Dive Lens", two words. Identifiers keep "DiveLens" / "divelens".

## Never change

Existing Lightroom catalogs and settings depend on these:

- the plug-in identifier `com.querton.divelens` and the app identifier `com.querton.divelens.desktop` (it decides where settings are kept);
- the ids of the metadata fields in `Metadata.lua`, all released: fields are added, never renamed; only displayed labels change;
- the collection set "Dive Lens" and the collection names built in `core/src/collections.rs` ("<dive number> - <site>").

Also never:

- move the `third_party/libdivecomputer` submodule unless I ask: it is pinned to a validated commit;
- copy Adobe Lightroom SDK files, or the 0.x plug-in's licence code, compiled Lua or `luac5.1`, into the repository.

## Versions

- The version of Dive Lens is set only in `app/package.json`, with `npm run set-version <version>`, which copies it to `plugin/DiveLens.lrdevplugin/Info.lua`, `Cargo.toml` and `Cargo.lock`. Never edit a copy by hand: `app/src-tauri/tests/version.rs` fails when one differs. A version change that reaches `main` triggers the release workflow.
- `npm run release -- <patch|minor|major|prerelease|version>` pushes a branch and opens a pull request set to merge by itself: never run it unless I ask.
- An urgent fix of the latest stable version, while `main` holds newer work (a beta), goes through a correction branch `release/<major>.<minor>` created from that version's tag (`release/2.3` from `v2.3.0`): the fix reaches it through a pull request, `npm run release -- patch` run on that branch publishes the corrective version (only a patch, only while the branch holds the latest published stable version), and the same fix goes to `main` through an ordinary pull request (`docs/architecture.md`, "Packaging, installation and releases").
- Compatibility numbers, separate from the version, each raised only when its own format changes:
  - `PROTOCOL` in `lightroom.rs` and `Link.lua`, both together, when a message changes in a way the other side would misread;
  - `schemaVersion` in `Metadata.lua`, when a field is added or its definition changes;
  - `CURRENT_VERSION` in `app/src-tauri/src/settings/file.rs` and in `app/src-tauri/src/apply/offsets.rs`, when the file layout changes, keeping older files readable.
- A beta is a version with a label (`2.3.0-beta.1`), published like any other and offered only to divers who tick "Get beta versions". A beta never changes the settings or offsets files in a way the previous stable version cannot read; before publishing a beta that adds or changes a Dive Lens field, check in Lightroom that going back to the stable version keeps the values (`docs/architecture.md`, "Updates and betas").

## Git & GitHub

- Never work on `main` or on a correction branch `release/<major>.<minor>`: both change only through pull requests. Branches are `<type>/<short-kebab-slug>`, with the issue number when there is one (`fix/12-empty-profile`).
- Commits follow Conventional Commits: `<type>(<scope>): <description>`, imperative, lower-case, no trailing period, at most 72 characters. Types: `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `style`, `revert`. Scopes: `core`, `macdive`, `subsurface`, `bluedive`, `app`, `plugin`, `link`, `site`, `deps`, and one per new dive application.
- Pull requests are squash-merged: the title follows the commit format. Fill in `.github/pull_request_template.md`, including "Visible choices".
- Never switch the branch of a working tree: parallel work goes in a separate worktree, on its own branch.
- Commit and push on the work's branch without asking, and open the pull request when the work is ready for review. Never merge: I merge pull requests myself.
- Never open an issue, comment on GitHub, force-push or rewrite pushed history unless I ask explicitly.
- CI is free (public repository): no need to batch pushes.
- Point out unrelated changes in the working tree instead of committing them. Never commit build output or generated files.
