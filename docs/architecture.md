# Dive Lens: architecture

The system as built, and the decisions that still constrain it. Update this page when a story changes one of them. What to build next lives in GitHub issues; the history of how these decisions were reached is in `docs/archive/` (French).

## Summary

| Decision | Choice |
| --- | --- |
| Product | Links underwater photos in Lightroom Classic with dive-log data |
| Parts | A Lightroom plug-in (Lua, no screen of its own) and a desktop app (Rust + Tauri 2, React + TypeScript), the only user interface |
| Systems | macOS (Intel and Apple Silicon) and Windows |
| Dive applications | MacDive (Mac), Subsurface (Mac and Windows), BlueDive (Mac) |
| Languages | English, French, German |
| Licence | Free and open source (GPL v3); no licence key, no trial |
| Distribution | GitHub Releases: a zip and an installer per system; automatic updates from the app |
| Documentation | `docs/user/`, one Markdown file per language |
| Website | https://divelens.querton.com, built from `docs/` by GitHub Pages |

## Plug-in and app

- The plug-in declares the Dive Lens fields, reads the catalog (photos, live selection), writes to it, and launches the app. Lightroom must stay open.
- Lightroom menus are shortcuts that open the app: "Open Dive Lens…" in Library › Plug-in Extras (the journey, step 1, with or without a selection) and "Dive Lens Settings…" in Help › Plug-in Extras. Choosing a menu while the app is open brings its window forward on the screen asked for.
- Lightroom's Plug-in Manager shows the version, the link state, "Open Dive Lens", "Open Settings", and links to the website and to GitHub.
- The app follows the Lightroom selection live. Nothing is written to the catalog before the diver clicks Apply. If the link is lost (Lightroom closed, plug-in reloaded), the app says so and disables Apply.
- Guided tours: a tour of a few bubbles per screen (`app/src/tour/`). On the five steps it starts by itself the first time the step shows its content; in Settings, only with the compass of the header. A bubble lights the element marked `data-tour` with its zone; a bubble whose zone is not on the screen is left out. It is the browser's modal dialog: a web view without one has no tour, and the compass is greyed.
- User guide: opened in the browser on GitHub, at the tag of the installed version, in the app's language, at the section about the screen (`app/src/tour/guide.ts`), by the "?" of the header: the step, Settings, "Troubleshooting" on the dive-log error screen, "Which diver?" on that screen. The section addresses are texts of each language; a test checks them against the headings of `docs/user/`.
- The link protocol number is raised on both sides together. A plug-in on an older protocol than the app shows as "Restart Lightroom", not as disconnected.

## Packaging, installation and releases

- One package per system: the folder `DiveLens.lrplugin` (the 0.x plug-in's name) with the app inside, its licence and libdivecomputer's (LGPL 2.1, `LICENSE-libdivecomputer.txt`). Shipped as a zip (`DiveLens-<version>-macOS.zip`, universal; `DiveLens-<version>-Windows.zip`) and as an installer (`DiveLens-<version>-macOS.pkg`, `DiveLens-<version>-Windows-Setup.exe`).
- The installers install for the current user only, without an administrator password, into Lightroom's own Modules folder (`~/Library/Application Support/Adobe/Lightroom/Modules`, `%APPDATA%\Adobe\Lightroom\Modules`), where Lightroom loads the plug-in by itself. Reason: the files belong to the user, so the automatic update can replace them. A reinstall starts from an empty folder; installing an older version over a newer one replaces the app too. The installers do not look for the 0.x plug-in: the guide asks to remove it first. Its settings carry over, because Lightroom keeps them under the plug-in id, which has not changed.
- Windows needs WebView2 (present on Windows 11 and most Windows 10).
- Release: `npm run release -- <patch|minor|major|prerelease|version>` writes the version everywhere and opens the pull request "build: release <version>", which merges itself when the checks pass. On merge, GitHub builds, signs and notarises, then drafts "Dive Lens <version>" with notes from the merged pull requests. Only the owner publishes the draft, which creates the tag `v<version>`. A published version is never rebuilt. A version with a label (`2.4.0-beta.1`) is a pre-release.
- Urgent fix: only when stable users cannot wait for `main`, a correction branch `release/<major>.<minor>` starts from the latest stable tag; the fix reaches it through a pull request, the same release command run there publishes the patch, and the fix also goes to `main` through its own pull request. Testers of a newer beta get the fix with the next beta. Ruled out: a permanent beta branch beside `main`.

## Signing

- Apple: the app and the `.pkg` are signed with Developer ID certificates (Application and Installer) and notarised with an App Store Connect API key, all in GitHub secrets. The certificates expire in December 2027: renew them before; published versions stay valid.
- Windows: not signed yet (SmartScreen asks for "Run anyway"). Planned: SignPath Foundation, free for open source, certificate in SignPath Foundation's name. Microsoft's own signing service is not open to individuals in Switzerland.
- Updates: every update file is signed with the Dive Lens update key, created once, kept outside the repository, never changed. The signature names the version.

## Catalog writes

- Apply makes two writes in a row under one Undo name, "Dive Lens" (Lightroom shows "Undo Dive Lens"):
  1. the Dive Lens fields (the altitude marker included), country, city, location, and the collections;
  2. GPS and altitude, writes and clears alike. No second write when there is no GPS or altitude to write.
- Reason: Lightroom does not undo a GPS position or altitude written in the same write as a location text field (checked 2026-11-14 with a minimal test plug-in; reported to Adobe). Written in a second write right after, they are undone. On Mac the two writes form one Undo step, as long as nothing is sent to the app or yielded in between; the progress shown stops at the end of the first write. On Windows they are two Undo steps (tester, 2026-12-09): the first takes back GPS and altitude, the second the rest. The plug-in's answer says whether GPS or altitude were written (`gpsWritten`), so that the Summary gives Windows divers the right number.
- The first time, the collection set is created in a separate write before them: a set created inside a write cannot be used until that write ends.
- If the second write fails after the first succeeded, the photos have their dive data and location but no GPS or altitude: the app says so and asks to undo "Dive Lens", then apply again. Remembered clock offsets are kept, since they are already on the photos.
- The Undo item's name follows Lightroom's language, the app's text its own: when they differ, the quoted name does not match the menu exactly. Accepted.

## Compatibility contract

Existing catalogs and settings depend on these. Never rename them.

- Plug-in id `com.querton.divelens`; app id `com.querton.divelens.desktop`.
- Dive Lens fields (`Metadata.lua`). Fields are added, never renamed; only the displayed labels change. They live in the catalog only, never in the photo file.

| Field | Content | Format |
| --- | --- | --- |
| DiveId | dive number | text (`700`); empty when the dive has none |
| StartDate, EndDate | dive start and end | local date and time of the dive site, in the system's date format |
| Duration | duration | `MM:SS` |
| MaxDepth | maximum depth | with its unit (`31.2 m`, `102 ft`); older photos may hold a number without unit, read as metres |
| TempHigh, TempLow | temperatures | `28.0°C`; zero and negative values are written |
| Rating | dive rating | stars |
| PhotoDepth, PhotoTemp, PhotoElapsed | values at the photo's time | as MaxDepth, as the temperatures, `MM:SS` |
| ClockOffset | clock offset applied to the photo | `±HH:MM` |
| Source | dive application | `MacDive`, `Subsurface` or `BlueDive` |
| WrittenAltitude | the GPS altitude Dive Lens wrote, in metres, as text | hidden: no title, in no panel, not searchable |

- Lightroom's Dive Lens panel shows four titled sections: Photo, Dive, Site (with Lightroom's location fields and the GPS altitude under the GPS), Technical (clock offset, source).
- The field schema version goes up with each field change, without migration: adding fields keeps existing values (Lightroom SDK).
- Standard fields: country ← site's country, city ← site's location, location ← site name, GPS ← site's coordinates.
- Collections: the set "Dive Lens" (default place; the diver can choose another in Settings) and one collection per dive, "<dive number> - <site>". A dive without a site is "<number> - <Unknown site>" in Dive Lens's language at Apply; without a number, the dive's date and time replace it. Photos never get the "Unknown site" text. No collection is ever renamed or deleted: a name that changed gives a new collection beside the old one.
- Settings of the 0.x plug-in (MacDive database place, dive order) are read once, because Lightroom keeps them under the plug-in id. Not after a settings import. The dive order stays in the settings file for older versions only: no list uses it, each step opens in its default order.

## The journey: what Apply writes

One journey in five steps: Photos › Dives › Clocks › Review & Apply › Summary. Step 1 chooses the path.

- **Catalog path**: the diver ticks one or more dives; each photo goes to the dive its time falls in.
- **Selection path**: the diver chooses one dive (or "No dive — location only"); every selected photo is attached to it, whatever its time.

Rules for both paths:

- A photo's reference time is its original capture time (the adjusted one when there is none), plus its camera's clock offset. Lightroom searches by capture date only by whole day and on the adjusted time: the plug-in asks for the dive days plus one day each side, the app filters on the original time.
- The dives, their profiles and the application they come from are read once, when the photos are searched. Apply writes those, without reading the log again; if the log set in Settings changed meanwhile, Apply is refused. Only the latest search counts.
- Step 4 options, ticked on every run except "Copy depth to GPS altitude", unticked on every run; nothing is remembered between runs. At least one of Dive details, Site details, Create collections must be ticked.
  - Dive details off: no dive field, no per-photo data, no clock offset, no altitude written or cleared.
  - Site details: location and GPS can be ticked separately. A site without country, city or GPS leaves the values already on the photo (a phone's GPS, a GPX track).
  - Another site: replaces the dive's site for every photo written; the collection keeps the dive's name.
  - Create collections off: no collection created or changed.
- Clock offsets used are remembered per camera (model and serial number) and per dive application, after Apply, also when only GPS and altitude failed.

Differences between the paths, kept on purpose:

| Subject | Catalog | Selection |
| --- | --- | --- |
| Photos written | those placed in a dive or its margin; ignored cameras and photos outside the dives untouched | every photo selected at the click |
| Photo outside the dive's times | (margin) dive data, location and clock offset, no per-photo data | dive data and location, no per-photo data, no clock offset |
| Same dive, photo now without depth | per-photo data rewritten, Dive Lens's altitude cleared | nothing touched |
| Profile that cannot be decoded | Apply fails | dive data written without per-photo data |
| Offsets remembered | cameras with a photo placed | cameras with a photo in the dive |

Catalog path:

- A photo in the dive (start ≤ corrected time ≤ end) gets everything; a photo only in the margin ("Include photos taken at the surface", 0 min by default, never remembered) gets dive data and location but no per-photo data. A photo in two margins goes to the nearest dive. A dive without photos gets no collection.
- Applying again only adds: photos placed wrongly before stay where they are, and photos taken again get their values rewritten.
- A camera or dive-computer clock changed during a trip is handled as two separate runs.

Selection path:

- A value missing from the chosen dive clears the old Dive Lens value: the fields describe one dive.
- The selection must be exactly the one shown when Apply writes per-photo data; otherwise nothing is written and the selection is read again.
- A photo that already holds **another** dive (source, start and number not all equal) loses its per-photo values, unless it gets new ones. Its collection stays: moving it is the diver's choice. A change of system date format between two writes makes the same dive look like another one; accepted.

Altitude ("Copy depth to GPS altitude"):

- The depth is always written to its Dive Lens field; the option also copies it to the GPS altitude, negative, always in metres (the field's standard), on the photos that get a depth. It replaces any altitude already there.
- Each altitude Dive Lens writes is recorded in WrittenAltitude (first write); the altitude itself goes in the second write. When Dive Lens considers clearing an altitude (photo moved to another dive, or losing its depth):
  - marker present and equal to the altitude (to the centimetre): it is Dive Lens's, cleared with its marker;
  - marker present but different: the altitude stays, the marker is cleared;
  - no marker (photos written before the marker existed): cleared only if it equals the altitude derived from the depth written on the photo, to the decimetre.
- In doubt, the altitude stays: the field is shared with the camera, the diver and other software.

## Per-photo data

- Depth, temperature and elapsed time only (no tank pressure, no PPO2), from the profile at the photo's corrected time, by linear interpolation between the two samples around it. Empty for a dive without a profile and for photos outside the dive's times.

## Updates and betas

- The app checks at launch, at most once a day (setting on by default, plus "Check now"); an automatic check that fails shows nothing. The whole package is replaced, app and plug-in. Nothing installs without the diver's click, nor during a catalog write.
- Hosting: GitHub Releases. Each version publishes `latest.json`, naming each system's file and signature. A draft is never offered. For betas, the app reads the public list of published releases.
- Mac: the zip is unpacked beside the plug-in folder, checked (Apple signature included), then swapped; the old version stays hidden beside it until the next launch and is restored if the swap fails. Windows: the installer runs silently on the folder in place. Nothing may remain beside the folder under a `.lrplugin` name: Lightroom would load it as a second Dive Lens.
- A copy that cannot update itself (read-only folder) offers "Download from GitHub". A development build never checks.
- After an update, while Lightroom runs the old plug-in, the app asks to restart Lightroom.
- No release notes in the app, only a link to the release page: no text comes from the server.
- Betas: offered only to divers who tick "Get beta versions" (off by default). Ticked: the newest published version, beta or stable; unticked: the latest stable. On a beta, when the latest stable is older, "Go back to the stable version" installs it and unticks the box.
- A beta never changes the settings or offsets files in a way the previous stable version cannot read: the stable version reads newer files and ignores what it does not know. What a beta wrote in the catalog stays after going back. Before publishing a beta that adds or changes a Dive Lens field, check in Lightroom that going back keeps the values.

## Website

- https://divelens.querton.com is a static site: GitHub Pages builds `docs/` of `main` with its own Jekyll, without a workflow of ours. `docs/_config.yml` leaves out what is not a page of the site. Ruled out: WordPress (the guide would be copied by hand), a front-end framework.
- Each page has one address per language: English at `/`, French under `/fr/`, German under `/de/`, the same path after that. No language is chosen from the browser. The section ids (`result`, `steps`, `compatibility`, `download`, `questions`) are the same in the three languages.
- Texts are in `docs/_data/<language>.yml`, layouts hold none; a page's title and description are in its front matter. The dive applications come from `docs/_data/apps.yml`, in the order BlueDive, Subsurface, MacDive.
- The user guide is one page per language, at `guide/`, made from `docs/user/` without changing it: GitHub shows the same files, which the "?" of the app opens. Their layout, title and description are in `docs/_config.yml`; `guide.html` makes the table of contents from the chapters. The files stay Markdown that GitHub shows correctly: pictures with a path relative to the file, lists, folded blocks (`<details markdown="1">`) and blocks named by a class (`<div class="cards" markdown="1">`), which only the site styles. `guide.html` adds what GitHub does not show: the contents in three groups, the search box and the shortcuts (texts under `guide` in the data files), each chapter on its card, the dark twin of a picture named `-light`. `site.js` unfolds the block a link leads to. The headings the "?" of the app leads to never change without their address in the app's texts.
- The questions are in the data files, once: the page `faq/` shows them all with their answers open, the home page shows the first six.
- Each dive application has a page per language, at `<id>/`, reached from its card on the home page (`application.html`; texts under `application` in the data files).
- No cookie, nothing loaded from another host (fonts included). The theme is the device's until the theme button is used; that choice stays in the browser (`localStorage`). Every text is readable without scripts.
- Screenshots: `docs/images/site/<language>/`, one set per language, also used by the README; the app's five steps in the light and the dark theme, the page shows those of its own. The guide adds, in both themes, the guided tour and "Which diver?" (made from the built front end with invented divers, outside Lightroom: Lightroom's answers are replaced by fixed ones in a browser) and three strips cut out of `dives-*.jpg` (`window-buttons`, `status-lightroom`, `status-log`). They show some of the owner's dives, by the owner's choice (an exception to the rule on real dive logs), without the diver's name, the camera's serial number and the catalog's name. The three values at the top of the page are those of `lightroom.jpg`.
- The version and the download links are those of the latest stable release when the site is built. `.github/workflows/site.yml` asks for a new build when a stable version is published. GitHub runs that workflow from the release's tag: a version tagged on a correction branch started before the workflow existed needs a new build by hand (`gh api -X POST repos/Ventrilok/divelens/pages/builds`).
- `docs/check-site.mjs` checks the built pages (three languages, titles, links and passages, images, no outside request, structured data), on each pull request that touches `docs/`.

## Settings

- One readable JSON file with a version number, in the app's settings folder (decided by the app id). Each change is saved at once.
- Export and import: the settings file itself. Import replaces the current settings after confirmation; a file without a version number is refused; unknown settings are ignored; a missing dive log keeps its path and is reported, never silently replaced. Not exported: remembered clock offsets, the surface margin, the guided tours seen, the fact that 0.x settings were taken over.
- Remembered clock offsets: one file per dive application. Settings lists them and "Forget" removes one at once. A file is never half written; an unreadable one counts as empty.
- Guided tours seen: `tours-seen.json`, a list of screens; "Skip" adds the five steps, "Show them again" in Settings empties it. Apart from the settings file, where an older stable version would drop the field on its next save and an import would replace it. An unreadable file counts as empty.
- Changing the dive log in Settings resets the journey.

## Logs, reporting and privacy

- The app writes `DiveLens App.log` beside the plug-in's `DiveLens.log`, in Lightroom's log folder (`~/Library/Logs/Adobe/Lightroom/LrClassicLogs/`, `%LOCALAPPDATA%\Adobe\Lightroom\Logs\LrClassicLogs\`). "Show log" opens that folder. The chosen level applies to both. The app's log is size-limited, with one older copy kept.
- Logs hold dive sites and file paths: never attached to a GitHub issue. When needed, they are sent by e-mail to divelens@querton.com with the issue number. Real anonymised logs sent for a new dive application are accepted the same way, privately, and never committed.
- Security issues: GitHub's private vulnerability reporting or the same address (`SECURITY.md`). Only the latest published version is supported.
- The dive log is only read, never modified.

## Dive applications

### Common format

Each application has a reader that translates its data into one common format; the app and the plug-in know only that format. Each reader declares what it can provide, and the interface hides what is missing.

A dive: a stable id in the source; number, start, end, duration, max depth, max and min temperatures, rating; the diver, when the application has one; site, location, country, latitude and longitude; the profile (time, depth, temperature) when available. Wall-clock times exactly as the application shows them, metric units.

Reading never changes the database or its journal (`-wal`) and creates no file beside it; the only write is SQLite's shared index (`-shm`) while the application is open. Every reader reads the same fictional reference log of ten dives and passes the same tests (`docs/contributing/reference-log.md`). An application without a site list does not have to give the reference log's site without a dive.

General rule: every value is taken as the dive application shows it, to avoid any confusion.

### MacDive (Mac)

- SQLite database read in place, read-only; it may sit in iCloud.
- The profile comes from the dive computer's raw download that MacDive keeps (`ZRAWDATA`), decoded by libdivecomputer from the computer name MacDive records; Shearwater data is decompressed first. MacDive's own encrypted copy (`ZSAMPLES`) is not used. A `ZSAMPLES_JSON` column seen in some test databases was added by an external tool, not by MacDive. For Shearwater, libdivecomputer places the first sample at 10 s instead of 0 s; Dive Lens follows libdivecomputer, like Subsurface.
- A dive without a raw download has no profile: typed in by hand, or from an older computer imported before MacDive kept the download (on some logs, most dives).
- Start time: MacDive stores an instant with the time zone it shows the dive in; Dive Lens converts it to that zone, which gives back the dive computer's time. Without a zone, or with an unreadable one, the instant is read as GMT. Until 2.1.0 the zone was ignored; photos tagged then are not corrected automatically, applying again rewrites them.

### Subsurface (Mac and Windows)

- Read-only, from an XML file (`.xml` or `.ssrf`) or from git storage (the local copy of Subsurface's cloud storage). From git storage, Dive Lens reads the latest commit of the active logbook, or the only one; several without an active one is reported. Only Subsurface's current format is read; an old file asks to open and save it again in Subsurface.
- Several dive computers on one dive: the first, the one Subsurface shows, gives the profile, max depth, temperatures and per-photo data. "No Computer" and "manually added dive" are dives without a profile.
- Site name "Country / Location / Site" is split only when the site's country and city are empty and the name has exactly three parts; otherwise the whole name is the site. Country and city are optional.
- Duration and end: as Subsurface shows them (it stops at the surface, shorter than MacDive's).
- Temperatures: min = water temperature, else the profile's coldest sample; max = the profile's warmest sample, else the water temperature. Never the air temperature.
- Rating 1 to 5 stars as is; 0 or missing = no rating. "Invalid" dives are read and shown with a badge. Trips are ignored.
- Ids: a dive by its start time (with a suffix for equal starts), a site by Subsurface's id. Neither is kept between sessions nor written on photos.

### BlueDive (Mac)

- SQLite database read in place, read-only. Only dives are read: no certifications, insurances, equipment, bookmarks or attached photos. A dive imported on the iPhone shows only once BlueDive is up to date on the Mac.
- Units: each dive stores the unit its values were recorded in (`importDistanceUnit`, `importTemperatureUnit`); the reader converts dive by dive to metres and °C, any other value counting as metres and °C, as in BlueDive. BlueDive's display settings (`depthUnit`, `temperatureUnit`, outside the database) only give the "Like BlueDive" units choice.
- Start time: the instant stored plus the UTC offset BlueDive keeps for each dive (`importUTCOffsetSeconds`), read as UTC; it does not depend on the Mac's time zone. Dives without an offset are left out, and Settings counts them with BlueDive's own fix ("Review Older Dive Times"). The dive computer's raw data is not read.
- Duration: BlueDive's seconds when they agree with its minutes, else the minutes; end = start + duration. Profile: as BlueDive records it, converted.
- Sites: no site list in BlueDive; Dive Lens builds the "Another site" list from the dives, one line per name, location and country. A dive without a site has an empty name or one of BlueDive's "unknown site" texts in its six languages; a location "Unknown" in those languages counts as empty. GPS: the entry point, else the exit point; 0/0 is no GPS.
- Divers: names come from the dives.
- macOS privacy: reading is refused at first without a prompt (seen on macOS 27.2 with the signed app). The diver allows it in System Settings › Privacy & Security › Files & Folders, where macOS adds two BlueDive lines under Dive Lens (the database and BlueDive's settings). Dive Lens tries both reads at once so both lines appear together. Settings refused but database allowed: dives show in m and °C.

### Adding an application

Follow `docs/contributing/reference-log.md`, starting from the example reader `core/src/skeleton.rs`. Each new application is its own epic.

## Lightroom facts relied on

- Plug-in fields are text: Lightroom can search and browse them by value, but probably not filter "below 30 m". Not checked.
- A field without a title appears in no panel and cannot be searched or filtered.
- Every change of selection is an Undo step: Undo checks are run before clicking any photo.
- Lightroom loads a plug-in only when it starts.
