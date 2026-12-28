# Dive Lens — User guide

Dive Lens links your underwater photos in Adobe Lightroom Classic with your dive log. It reads your log from **MacDive** (Mac), **Subsurface** (Mac and Windows) or **BlueDive** (Mac). In one journey of five steps, you choose the photos and the dives, set the camera clocks, check what will be written, then apply: Dive Lens puts the photos in one collection per dive and writes the dive data on them: dive number, times, depth, temperatures, rating and site. When the dive has a profile, each photo also gets the **depth, water temperature and time into the dive at the moment it was taken**.

Dive Lens is free and open source (GPL v3).

> The examples (dives, sites, cameras) are fictional.

---

## 1. Install

> **Before you start.** You need Lightroom Classic and MacDive, Subsurface or BlueDive on the same computer. On Windows, only Subsurface is available.

<details markdown="1">
<summary>Coming from the previous Dive Lens plug-in (0.9 and earlier)?</summary>

Before using the installer, remove the old plug-in:

1. In Lightroom, open **File › Plug-in Manager…**.
2. Choose Dive Lens, click **Remove**, then **Done**.

Good to know:

- If **Remove** is greyed out, the old plug-in is already where the installer will replace it: there is nothing to do.
- Your photos keep their dive data.
- The app takes over your previous settings (the log location) on its first launch.
- Dive Lens is now free: there is no licence key any more.

</details>

### With the installer

1. Quit Lightroom.
2. Download the installer for your system: `DiveLens-<version>-macOS.pkg` or `DiveLens-<version>-Windows-Setup.exe`.
3. Open it and follow the steps. It installs Dive Lens for your account only, without an administrator password.
4. Start Lightroom: Dive Lens is in **Library › Plug-in Extras**. There is nothing to add in the Plug-in Manager.

> On Windows, the installer is not signed yet: Windows may show **"Windows protected your PC"**. Click **More info**, then **Run anyway**.

<details id="with-the-zip-by-hand" markdown="1">
<summary>With the zip, by hand</summary>

1. Download the zip for your system: `DiveLens-<version>-macOS.zip` or `DiveLens-<version>-Windows.zip`.
2. Unzip it. You get a folder named **DiveLens.lrplugin** (on a Mac it looks like a single file). The Dive Lens app is inside it.
3. Move this folder to a place where it will stay, for example your Documents folder. Lightroom loads it from there each time it starts. If you used the previous plug-in, quit Lightroom and replace the old DiveLens.lrplugin folder with the new one at the same place instead: you can then skip step 4.
4. In Lightroom: **File › Plug-in Manager… › Add**, choose the **DiveLens.lrplugin** folder, then **Done**.

> On a Mac, the first time Lightroom opens the app, macOS may ask you to confirm opening an app downloaded from the internet: click **Open**. On Windows, the app is not signed yet: if Windows shows **"Windows protected your PC"**, click **More info**, then **Run anyway**. You only do this once.

</details>

<details id="webview2-on-windows" markdown="1">
<summary>WebView2 on Windows</summary>

The app needs Microsoft's **WebView2**, which is already present on Windows 11 and on most Windows 10 computers. If the app does not open, install the "Microsoft Edge WebView2 Runtime" from Microsoft's website.

</details>

<details id="uninstall" markdown="1">
<summary>Uninstall</summary>

Your photos keep their dive data and their collections in the catalog: they come back if you install Dive Lens again.

**On a Mac**

1. Quit Lightroom.
2. In the Finder, choose **Go › Go to Folder…**, paste `~/Library/Application Support/Adobe/Lightroom/Modules`, then move **DiveLens.lrplugin** to the Trash. If you installed Dive Lens from the zip, remove it first in **File › Plug-in Manager…** (**Remove**), then move the DiveLens.lrplugin folder to the Trash from where you had put it.
3. Optional, to erase Dive Lens's settings as well: move the folder `~/Library/Application Support/com.querton.divelens.desktop` to the Trash.

**On Windows**

1. Quit Lightroom.
2. **Settings › Apps › Installed apps › Dive Lens › Uninstall**. If you installed Dive Lens from the zip, remove it in **File › Plug-in Manager…** (**Remove**), then delete the DiveLens.lrplugin folder from where you had put it. Once Dive Lens has updated it, a copy installed from the zip is listed in **Installed apps** too: uninstall it from there.
3. Optional, to erase Dive Lens's settings as well: delete the folder `%APPDATA%\com.querton.divelens.desktop`.

</details>

---

## 2. Open Dive Lens

**Dive Lens has no window inside Lightroom: everything happens in the Dive Lens app, which Lightroom opens for you.**

> **Keep Lightroom open.** Lightroom must stay open while you use the app.

### From Lightroom

- **Library › Plug-in Extras › Open Dive Lens…** opens the app at step 1 of the journey (section 3), whether photos are selected or not.
- **Help › Plug-in Extras › Dive Lens Settings…** opens it on **Settings** (section 9).
- **File › Plug-in Manager…**: the Dive Lens entry also has **Open Dive Lens** and **Open Settings** buttons, and links to the Dive Lens website and to its source code on GitHub.

<details markdown="1">
<summary>If the app is already open</summary>

- The menu brings its window to the front.
- During the journey, **Open Dive Lens…** takes you back to step 1 and keeps your choices.
- On the summary, it starts a new run.

</details>

### The first time

1. Open **Settings** and choose your dive application and the location of your log (section 9).
2. With BlueDive on macOS 27: allow Dive Lens to read it, in System Settings (section 11).
3. If your MacDive or BlueDive log holds the dives of several divers: choose which one (see "Which diver?" below).

### The window

<div class="zone" markdown="1">

**At the top right: three buttons**

![The compass, the question mark and the gear](../images/site/en/window-buttons-light.png)

- **The compass** plays the guided tour of the screen.
- **The ?** opens this guide in your browser, at the section about the screen.
- **The gear** opens **Settings** (section 9).
- The compass and the gear are greyed while Dive Lens writes to Lightroom.

</div>

<div class="zone" markdown="1">

**At the bottom left: Lightroom**

![The status bar, on the Lightroom side](../images/site/en/status-lightroom-light.png)

- The state of the link: **Lightroom connected**, **Lightroom not connected**, or **Restart Lightroom**.
- **Catalog:** the name of the catalog open in Lightroom.
- **Catalog size:** how many photos it holds, counted again each time you come back to step 1.
- **Selected photos:** how many are selected in Lightroom, live (**none** when none is).

</div>

<div class="zone" markdown="1">

**At the bottom right: your dive log**

![The status bar, on the dive log side](../images/site/en/status-log-light.png)

- **Dive log app:** MacDive, Subsurface or BlueDive.
- **Diver:** the diver whose dives are shown (MacDive and BlueDive only; absent when the log has no diver).
- **Dives logged:** how many dives are shown.
- While Dive Lens asks which diver, the diver and the number of dives are both absent.

</div>

<blockquote class="warning" markdown="1">

**When the status bar reports a problem**

- **Lightroom not connected**: nothing can be written. Check that Lightroom is open and the plug-in is enabled in the Plug-in Manager.
- **Restart Lightroom**: Dive Lens was updated while Lightroom was open. Quit Lightroom and start it again.

</blockquote>

### The guided tours

<div class="step-row" markdown="1">

The first time you reach each step of the journey, a short tour shows you around: the screen darkens, one part of it stays lit, and a bubble next to it says what to do there.

- **Next** and **Back** move between the bubbles.
- **Done**, on the last one, closes the tour: that step does not show it again by itself.
- **Skip**, or the **Escape** key, stops the automatic tours of every step.
- **The compass**, at the top, plays a tour again: on any step, or in Settings, where no tour starts by itself.

![A bubble of the guided tour at step 1](../images/site/en/tour-light.jpg)

</div>

<details markdown="1">
<summary>Good to know about the tours</summary>

- The tours work without Internet; the guide needs it.
- Your choices do not change during a tour.
- The compass is greyed when there is nothing to show: while the dive log is being read or the photos are being looked for, when the dive log cannot be read, and on "Which diver?".
- On these last two screens, the **?** opens this guide at the section that helps.

</details>

### Which diver?

<div class="step-row" markdown="1">

Dive Lens shows one diver's dives at a time. When your MacDive or BlueDive log holds the dives of several divers and none is chosen yet, this screen replaces the journey.

1. Click your line: each diver is listed with their number of dives, and nobody is selected in advance.
2. Click **Continue**, greyed until you choose.

![The "Which diver?" screen](../images/site/en/diver-light.jpg)

</div>

<details markdown="1">
<summary>When this screen shows, and how to change the diver</summary>

- It shows the first time you open Dive Lens, or when you choose a dive log.
- It comes back when the diver you had chosen is no longer in the log and several others remain.
- You can change the diver later in **Settings** (section 9), which stays reachable from this screen.
- With a single diver, there is no question. Subsurface has no divers and nothing changes.

</details>

---

## 3. The journey

Five steps, shown at the top:

<div class="steps-index" markdown="1">

1. [Scope](#step-1--scope)
2. [Dives](#step-2--dives)
3. [Clocks](#step-3--clocks)
4. [Review & Apply](#step-4--review--apply)
5. [Summary](#step-5--summary)

</div>

> **You stay in control.** Nothing is written in Lightroom before you click **Apply to N photos** at step 4.

<details markdown="1">
<summary>Moving through the journey</summary>

**Next** moves on and **Back** goes back; a click on a step already done goes back to it too, except from the summary. Under the steps, a line starting with **Photos:** recalls what you chose.

The bar with **Back** and **Next** (or **Apply to N photos**) stays at the bottom of the window, just above the status bar, and the steps stay at the top: when the window is small, only the content in between scrolls. Nothing is ever hidden under the bar.

</details>

### Two paths

<div class="cards" markdown="1">
<div class="card" markdown="1">

**Entire catalog**

Dive Lens finds the photos of one or more dives by their capture time.

**Best for:** a whole trip.

</div>
<div class="card" markdown="1">

**Lightroom selection**

You attach the photos you selected in Lightroom to a dive you choose.

**Best for:** a precise selection, or photos without a reliable time.

</div>
</div>

<details markdown="1">
<summary>The two paths in detail</summary>

Step 1 asks the one real question: which photos?

- **Entire catalog**: you tick one or more dives, and Dive Lens looks in the whole catalog for the photos taken during each one. Each photo goes to the dive that matches its time. For a whole trip or a series of dives. The photos selected in Lightroom are ignored.
- **Lightroom selection**: the photos you selected in Lightroom. You choose one dive, and all of them are attached to it, whatever their time. For photos without a reliable time, to attach photos to a dive by hand, or to give them only a location (section 7).

Choosing the other path at step 1 starts the next steps again: dives, clocks and options.

</details>

### Step 1 — Scope

<div class="step-row" markdown="1">

**Choose how to find the photos.**

- **Entire catalog**: Dive Lens finds the photos by their capture time.
- **Lightroom selection**: you select the photos in Lightroom and attach them to one dive.

![Step 1 — Scope](../images/site/en/scope-light.jpg)

</div>

<details markdown="1">
<summary>Details, options and special cases</summary>

"Which photos to work on?" Two cards: **Entire catalog**, or **Lightroom selection**. The selection card follows Lightroom live: the cameras and the day of the selected photos, and up to six thumbnails. With no photo selected, it is greyed and says **No photos selected**: select photos in Lightroom and it lights up. Choose a card, then **Next**.

</details>

### Step 2 — Dives

<div class="step-row" markdown="1">

**Choose the dives to match with your photos.**

- Find the dives with the search and the filters.
- Look at the profile and the site before going on.

![Step 2 — Dives](../images/site/en/dives-light.jpg)

</div>

<details markdown="1">
<summary>Details, options and special cases</summary>

The list shows every dive of your log (the chosen diver's and those without a diver, if your log has several divers), newest first and grouped by month. Search by number, site, location or country, and narrow down with the filters (**Period**, **Country**, **Depth**, **Rating**, **With profile**, **With GPS**, **With notes**). Click a column title to sort the list by it: **No.**, **Date**, **Site**, **Country**, **Duration**, **Max depth**, **Temp.** or **Rating**. Sites and countries go from A to Z, everything else from the largest to the smallest; click the same title again to reverse the order. An arrow marks the sorted column. A dive without the value comes last when the largest come first, and first otherwise. The list is grouped by month only when sorted by date, and opens newest first each time you come to this step. Click a dive to see its details on the right: profile, duration, max depth, temperatures, rating, site GPS with a map, and your notes.

Each row has three marks at its end, shown only when the dive has it: **Profile**, **GPS** (its site has a GPS position) and **Notes**. Otherwise the cell stays empty. Hover over a mark to read it, for example "Site GPS available". The **GPS** column and the **With GPS** filter show only when the dive application gives site positions, as MacDive, Subsurface and BlueDive do.

- **Entire catalog**: tick one or more dives, then **Next**. The bar shows how many are ticked and their days; **Deselect all** unticks them.
- **Lightroom selection**: click one dive, then **Next**.
  - The dive whose times cover the selection carries the **Covers the selection** badge. It uses the last offset applied to each camera, then the offsets you set at step 3. It is only a hint: you choose.
  - The first row, **No dive — location only**, is for giving the photos only a location (section 7).

A dive **without a profile** (entered by hand, or from an older dive computer whose download MacDive did not keep) still works: its photos get the dive data and the site, but no depth, temperature or time.

</details>

### Step 3 — Clocks

<div class="step-row" markdown="1">

**Match the time of your cameras with the time of the dive log.**

- Use **Suggest** or **Suggest for all**.
- Check how many photos each dive gets.

![Step 3 — Clocks](../images/site/en/clocks-light.jpg)

</div>

<details markdown="1">
<summary>Details, options and special cases</summary>

**Camera clocks.** A camera's clock is rarely exactly on time with the dive computer, and is often still on the time of home. Each camera has a card (two bodies of the same model are told apart by serial number). Set the difference between its clock and the dive log's:

- **Suggest** proposes the offset that puts the most photos in the dives. It tries every quarter of an hour between −14 h and +14 h, so it also finds a forgotten time zone.
- **Suggest for all** does it for every camera at once, without touching cameras you set by hand or ignore.
- You can also set the offset yourself, with the slider or in the field: + if the camera is behind, − if it is ahead. The field takes hours and minutes only: type `0230` or `2:30` for +02:30. Type `+` or `-`, or click the sign, to change it. **Enter** sets the offset, **Escape** brings back the previous one, and the up and down arrows add or remove one minute.
- Each card starts from the last offset applied to that camera, on either path (**remembered offset**); with none, it starts at +00:00. Offsets are remembered separately for each dive application. **Settings › Remembered clock offsets** lists them and forgets the one of a camera (section 9).

**Preview by dive.** The dives are listed by date, oldest first; click **No.**, **Site**, **Dive** or **Photos** to sort by that column, and again to reverse the order (**Photos** twice brings the dives without photos to the top). The counts follow your settings: photos per dive, cameras, and the per-photo data each dive gives (**Depth · temp. · time**, **No profile: dive data only**, **Surface photos only**). For a dive with no photo, its count, 0, and **No photo — clock changed?** are written in orange: a camera clock was often changed during the trip (section 11).

On the **Entire catalog** path:

- Dive Lens looks in the whole catalog for the photos taken over the period of the dives ticked.
- **Ignore** leaves out a camera, for example a phone that stayed on the boat: its photos are neither counted nor tagged.
- **Include photos taken at the surface**: up to N minutes before and after each dive, for photos taken on the boat just before going in or just after getting out. 0 minutes by default, and back to 0 on every run (**Handle dive N separately** and **Handle these dives separately** keep it). These photos get the dive data, without depth.
- **Outside the dives**: the photos of the period that fall in no dive, even with the margin (on land, on the boat…). They get nothing (section 7).

On the **Lightroom selection** path:

- The photos are attached to the chosen dive whatever their time. The clock only gives them a depth: only those taken during the dive get one.
- One card per camera of the selection. There is no **Ignore** (remove a photo from the selection in Lightroom instead) and no surface margin.
- **Outside the dive's times** lists the photos taken before or after the dive, for example "Taken at 15:45, 7 minutes after getting out of the water. Attached to the dive anyway: it gets its data and its location, without depth."
- A dive without a profile shows "No profile: no per-photo data" instead of the camera clocks, and a dive whose profile cannot be read "Profile could not be read: no per-photo data": the dive data are then written without per-photo data.
- With **No dive — location only**, this step is skipped: **Clocks** is greyed in the steps.

</details>

### Step 4 — Review & Apply

<div class="step-row" markdown="1">

**Check exactly what will be written in Lightroom.**

- Choose the dive data, the location and the collections.
- Check the summary, then click **Apply to N photos**.

![Step 4 — Review & Apply](../images/site/en/review-light.jpg)

</div>

<details markdown="1">
<summary>Details, options and special cases</summary>

"What Dive Lens writes in Lightroom." The same options on both paths. They are all ticked on every run, except **Copy depth to GPS altitude**, which is unticked on every run: nothing is remembered from one run to the next. On the right of each option, its effect on this run, for example "12 photos · 9 with depth". [Section 4](#4-which-options-for-which-need) shows what each combination of options writes on the photos, and which options to choose for which need.

**Metadata**

- **Dive details**: dive number, start, end, duration, max depth, temperatures, rating and source (the dive application). On the photos taken during the dive, also the depth, temperature and time into the dive, and the clock offset.
  - **Copy depth to GPS altitude**, under it, greyed when **Dive details** is unticked: also writes the depth in the GPS altitude, as a negative value, in metres, on the photos that have a depth (section 6).
- **Site details**: the location and GPS of the dive's site, or of another site of your log.
  - **Entire catalog**: **Each dive's site**, or **Other site, the same for all photos…**.
  - **Lightroom selection**: **Dive's site: \<name>**, or **Other site…**.
  - **Other site**: chosen by country › location › site among the sites of your log. Its GPS can be edited before applying, in decimal degrees (for example `12.5000` and `-45.2500`). The collections keep the name of their dive's own site. BlueDive has no list of sites: Dive Lens builds one from the dives.
  - **Location**: country, city and location. **GPS**: the position. Untick one to write only the other. A site without GPS leaves the GPS already on the photo in place.

**Collections**

- **Create collections** (an option of this step, no longer a Lightroom menu): on the **Entire catalog** path, one collection per dive that has photos, usually named "\<number> - \<site>" (section 5); on the **Lightroom selection** path, the chosen dive's collection, which gets all the selected photos. A photo already in the collection is not added twice. Where the collections go is set in Settings: the link **Place in Settings** opens them (section 9).

**Good to know before applying** lists what gets nothing or less: the dives without photo and the photos outside the dives (**Entire catalog**), the photos that will get no depth (**Lightroom selection**), and the units used.

The bar at the bottom sums up what will be written ("N photos · N collections") and reminds you that it can be undone in Lightroom. Click **Apply to N photos**. On the **Entire catalog** path, N is every photo found in the dives ticked. On the **Lightroom selection** path, the photos selected in Lightroom **at the moment you click** are written.

**Apply** stays greyed, with the reason in the bar, until something can be written, for example:

- "Tick at least one option";
- "Choose a site", while no site is chosen under **Other site**;
- "Select photos in Lightroom", when the selection is empty;
- "Nothing to write with these options.";
- the collection set chosen in Settings is no longer in the catalog (only with **Create collections** ticked): **Open Settings** lets you choose another place;
- Lightroom is not connected.

</details>

### Step 5 — Summary

<div class="step-row" markdown="1">

**Read what was done.**

- Check the photos written and the collections created.
- If needed, handle the dives left without photos separately.

![Step 5 — Summary](../images/site/en/summary-light.jpg)

</div>

<details markdown="1">
<summary>Details, options and special cases</summary>

**Written in Lightroom**: **Photos tagged** (the photos written, those only put in a collection included), **With depth**, and **Collections**, then each collection with its number of photos, **created** or **added to**. Then the warnings (dives without photo, photos outside the dives, photos without depth) and the reminder of how to undo (section 8).

- **Entire catalog**: **Back to scope selection** returns to step 1 and starts a new run: **Entire catalog** is still chosen, no dive is ticked and the options are back to their defaults. When a dive got no photo, **Handle dive N separately** (or **Handle these dives separately**) goes straight to step 3 with only those dives ticked, and looks for their photos again: give their camera its own offset (section 11).
- **Lightroom selection**: **Done** returns to step 1 and starts a new run in the same way, the **Lightroom selection** card still chosen.

</details>

---

## 4. Which options for which need

Start from the result you want. The full tables are further down, to check exactly what each option does.

<div class="cards" markdown="1">
<div class="card" markdown="1">

**Tag a whole trip**

**Entire catalog**, the trip's dives, then the options as they are.

[See the case](#case-1)

</div>
<div class="card" markdown="1">

**Create the collections only**

The same dives, offsets and margin; keep only **Create collections**.

[See the case](#case-2)

</div>
<div class="card" markdown="1">

**Give the boat photos a location**

**Lightroom selection**, then **No dive — location only**.

[See the case](#case-3)

</div>
<div class="card" markdown="1">

**Keep the GPS already on the photo**

Untick **GPS** under **Site details**.

[See the case](#case-6)

</div>
</div>

<details markdown="1">
<summary>Reference: what each combination of options writes</summary>

The options of step 4 decide what Dive Lens writes on each photo. This section shows what each combination writes, path by path, then which options to choose in situations divers often meet. The detailed rules are in [section 5](#5-what-is-written).

### How the options combine

- **Dive details**, **Site details** and **Create collections** are independent: what one of them writes never depends on the others, so the rows of the tables below combine (one exception, on the **Entire catalog** path: a dive whose profile cannot be read stops **Apply** whatever is ticked, note 1). For example, **Dive details** and **Create collections** ticked without **Site details** write the dive data and the collections, and leave the location and GPS as they are.
- **Copy depth to GPS altitude** works only with **Dive details**: unticking **Dive details** greys it.
- Under **Site details**, **Location** and **GPS** are independent too; unticking both is the same as unticking **Site details**. Both come from the dive's own site, or from **Other site**.
- **Other site** changes only the location and GPS written on the photos: each collection keeps the name of its dive's own site.
- Even with **Dive details** unticked, the photos are still matched to their dive by their time (**Entire catalog**), for the site and the collections.
- **No dive — location only** (**Lightroom selection** path) leaves only **Site details**: **Dive details** and **Create collections** are greyed, and the site is always **Other site…**.

The photos written:

- **Entire catalog**: the photos placed in a dive ticked, taken during the dive or in its surface margin. Ignored cameras and photos outside the dives are not touched.
- **Lightroom selection**: every photo selected at the moment you click **Apply**, whatever its time.

### What each photo gets

In the tables, "Kept" means that Dive Lens does not touch the field: the photo keeps what it had, from an earlier run, from the camera or from you. "None" under **Collection** means that no collection is created or changed: the photo stays in the collections it was already in. A site without a country, city, location or GPS leaves that value on the photo as it was. The dive fields written describe one dive only: a value the dive does not have, such as a temperature or a rating, is emptied.

**Entire catalog**

| Ticked at step 4 | Dive fields | Depth, temperature, time | Clock offset | GPS altitude | Country, city, location | GPS | Collection |
|---|---|---|---|---|---|---|---|
| Everything (the default) | Written | During the dive¹ | Written | Kept² | Each dive's site | Each dive's site | Its dive's |
| Everything, and **Copy depth to GPS altitude** | Written | During the dive¹ | Written | The depth³ | Each dive's site | Each dive's site | Its dive's |
| **Dive details** only | Written | During the dive¹ | Written | Kept² | Kept | Kept | None |
| **Dive details** and **Copy depth to GPS altitude** only | Written | During the dive¹ | Written | The depth³ | Kept | Kept | None |
| **Site details** only (**Location** and **GPS**) | Kept | Kept | Kept | Kept | Each dive's site | Each dive's site | None |
| **Location** only | Kept | Kept | Kept | Kept | Each dive's site | Kept | None |
| **GPS** only | Kept | Kept | Kept | Kept | Kept | Each dive's site | None |
| Everything, with **Other site, the same for all photos…** | Written | During the dive¹ | Written | Kept² | The other site | The other site⁴ | Its dive's⁵ |
| **Create collections** only | Kept | Kept | Kept | Kept | Kept | Kept | Its dive's |

**Lightroom selection**

| Ticked at step 4 | Dive fields | Depth, temperature, time | Clock offset | GPS altitude | Country, city, location | GPS | Collection |
|---|---|---|---|---|---|---|---|
| Everything (the default) | Written | During the dive¹ | During the dive¹ | Kept² | The dive's site | The dive's site | The dive's |
| Everything, and **Copy depth to GPS altitude** | Written | During the dive¹ | During the dive¹ | The depth³ | The dive's site | The dive's site | The dive's |
| **Dive details** only | Written | During the dive¹ | During the dive¹ | Kept² | Kept | Kept | None |
| **Dive details** and **Copy depth to GPS altitude** only | Written | During the dive¹ | During the dive¹ | The depth³ | Kept | Kept | None |
| **Site details** only (**Location** and **GPS**) | Kept | Kept | Kept | Kept | The dive's site | The dive's site | None |
| **Location** only | Kept | Kept | Kept | Kept | The dive's site | Kept | None |
| **GPS** only | Kept | Kept | Kept | Kept | Kept | The dive's site | None |
| Everything, with **Other site…** | Written | During the dive¹ | During the dive¹ | Kept² | The other site | The other site⁴ | The dive's⁵ |
| **Create collections** only | Kept | Kept | Kept | Kept | Kept | Kept | The dive's |
| **No dive — location only**, with **Location** and **GPS** | Kept | Kept | Kept | Kept | The other site | The other site⁴ | None |
| **No dive — location only**, with **Location** only | Kept | Kept | Kept | Kept | The other site | Kept | None |
| **No dive — location only**, with **GPS** only | Kept | Kept | Kept | Kept | Kept | The other site⁴ | None |

1. On the photos taken during a dive that has a profile: the depth, temperature and time into the dive at the moment of the photo.
   - **Entire catalog**: the other photos placed in a dive (in the surface margin, or in a dive without a profile) have these three values emptied. Every photo placed in a dive gets the clock offset.
   - **Lightroom selection**: the clock offset goes only on the photos taken during the dive, with their depth. The other photos keep their values when they already carry the same dive; when they carried another dive, its depth, temperature, time and clock offset are emptied.
   - A dive whose profile cannot be read: on the **Entire catalog** path, it stops **Apply**, whatever is ticked, when photos were taken during it: "The dive log could not be read: … Nothing was written." On the **Lightroom selection** path, its photos get the dive data without per-photo data.
2. Kept, except an altitude Dive Lens copied itself: it is cleared when the photo is attached to another dive without a new altitude and, on the **Entire catalog** path, when the photo is found again without a depth ([section 6](#6-depth-in-the-gps-altitude)).
3. On the photos that get a depth: that depth, as a negative GPS altitude in metres. The other photos as in note 2.
4. The GPS of the site picked, or the position you typed under it. Emptying both coordinates writes the site's own position: to keep the photos' GPS, untick **GPS**.
5. The collection keeps the name of the dive's own site.

### When Apply stays greyed

| Situation | What the bar says |
|---|---|
| Lightroom not connected | **Entire catalog**: "Lightroom not connected: photos cannot be found or written."; **Lightroom selection**: "Lightroom not connected: nothing can be written" |
| **Dive details**, **Site details** and **Create collections** all unticked; with **No dive — location only**, **Location** and **GPS** both unticked | "Tick at least one option" |
| **Other site** chosen, or imposed (**No dive — location only**, or a chosen dive that has no site), and no site picked yet, while **Location** or **GPS** is ticked | "Choose a site" |
| The position typed under **Other site** is not valid, while **GPS** is ticked | "Latitude between -90 and 90, longitude between -180 and 180, or both empty." |
| The options ticked leave nothing to write on any photo: for example **GPS** alone on a site without GPS, or **Location** alone on a site with no name, country or city | "Nothing to write with these options." |
| **Entire catalog**: no photo falls in the dives ticked | "No photo falls in the dives: adjust the clock offsets." |
| **Lightroom selection**: no photo selected | "Select photos in Lightroom" |
| **Create collections** ticked, and the collection set chosen in Settings is no longer in the catalog | "The collection set chosen in Settings (\<place>) is no longer in the catalog. Choose another place in Settings.", with **Open Settings** |

On the **Entire catalog** path, **GPS** alone (or **Location** alone) is not refused when only some of the dives' sites give it: only the photos of those dives get it. The effect on the right of **Site details** counts the photos that really get something, while **Apply to N photos** still counts every photo found.

</details>

### Use cases

<details id="case-1" markdown="1">
<summary>Tagging a whole trip, the first time</summary>

1. Choose **Entire catalog**.
2. Tick the trip's dives.
3. At step 3, **Suggest for all**, then check each camera's card and the preview by dive.
4. Leave the options as they are.
5. Click **Apply**.

Each photo taken during a dive gets the dive data, its site's location and GPS, the clock offset and, when the dive has a profile, its depth, temperature and time into the dive. Each dive with photos gets its collection, usually named "\<number> - \<site>" (section 5). The photos outside the dives get nothing: see the boat and the beach, below.

</details>

<details id="case-2" markdown="1">
<summary>Adding the collections later, without touching the photos' data</summary>

1. Choose **Entire catalog** and the same dives.
2. At step 3, each card starts from the last offset applied to that camera, which a later trip may have changed: set this trip's offsets again (a photo's Clock Offset field shows the one it got), and the same **Include photos taken at the surface** margin as the first time.
3. At step 4, untick **Dive details** and **Site details** and keep **Create collections**.

The bar reads "N collections · nothing is written on the photos". Each dive's photos go into its collection; a photo already in it is not added twice. The other way round works too: untick only **Create collections** to write the data without any collection.

</details>

<details id="case-3" markdown="1">
<summary>Photos taken on the boat or the beach between dives</summary>

On the **Entire catalog** path they fall outside the dives and get nothing.

1. Select them in Lightroom, then choose **Lightroom selection** and **No dive — location only**.
2. At step 4, pick the site by country › location › site and, if the beach is not where the site is, type its position under it.
3. Click **Apply**.

They get only the country, city, location and GPS: no dive field and no collection, and the dive data some of them may already carry stay as they are. To give them a dive's data instead, choose that dive: they get its data, its site and its collection, without depth ([section 7](#7-location-only-and-photos-outside-the-dives)).

</details>

<details id="case-4" markdown="1">
<summary>A dive without a profile</summary>

A dive entered by hand, or whose computer download the dive application did not keep, needs nothing special. Its photos get the dive data, the site and the collection, without depth, temperature or time, so **Copy depth to GPS altitude** has nothing to copy for them. On the **Entire catalog** path the clock offset still decides which photos belong to the dive, and is written on them; the preview by dive reads "No profile: dive data only". On the **Lightroom selection** path, step 3 reads "No profile: no per-photo data" and no clock offset is written.

</details>

<details id="case-5" markdown="1">
<summary>Correcting the site of photos already tagged</summary>

1. Select the photos in Lightroom, choose **Lightroom selection** and their dive.
2. At step 4, untick **Dive details** and **Create collections**, choose **Other site…** and the right site.
3. Click **Apply**.

Only the country, city, location and GPS change: the dive data and the collections stay. A value the new site does not have is not cleared: if the old site had a city and the new one has none, the old city stays; clear it in Lightroom. For the photos of several dives at the same site, do the same on the **Entire catalog** path with **Other site, the same for all photos…**, using the first run's clock offsets and surface margin: only the photos found in the dives get the new site. If the site is wrong in your dive log, correct it there instead and run the dive again: the photos get the new site, and with **Create collections** ticked, a collection with the new site's name is created next to the old one.

</details>

<details id="case-6" markdown="1">
<summary>Keeping a GPS position from the camera or set by hand</summary>

Untick **GPS** under **Site details**: the country, city and location are written, the position stays. Even with **GPS** ticked, a site without a position leaves the photo's own. If a position was replaced by mistake, **Edit › Undo Dive Lens** in Lightroom brings it back.

</details>

<details id="case-7" markdown="1">
<summary>The depth as GPS altitude, for maps and other software</summary>

Tick **Copy depth to GPS altitude**, under **Dive details**: each photo that gets a depth also gets it as a negative GPS altitude. The option is unticked on every run, so that you decide each time, knowing four things: the Dive Lens **Depth** field stays in Lightroom and is lost on export; the GPS altitude travels with exported photos and shows in other software; it is always in metres, whatever your units; and it replaces an altitude already on the photo (**Edit › Undo** brings it back). Details in [section 6](#6-depth-in-the-gps-altitude).

</details>

<details id="case-8" markdown="1">
<summary>Running Dive Lens again on photos already tagged</summary>

**Entire catalog**: running dives again only adds. Nothing is duplicated, the photos found again get their values written again with the offsets shown, and a photo that now falls in another dive gets that dive's data and collection but also stays in its old collection: remove it from there by hand. **Lightroom selection**: with the dive the photos already carry, the dive data are written again, and so are the depth, temperature, time and clock offset of the photos taken during the dive; the other photos keep theirs. With another dive, its data replace the old dive's, and the photos stay in the old dive's collection.

</details>

<details id="case-9" markdown="1">
<summary>Photos from two cameras with different clocks</summary>

**Entire catalog** handles them in one run: each camera has its own card at step 3 and its own offset; **Suggest for all** sets them all at once, without touching a card you set by hand; two bodies of the same model are told apart by their serial number. **Ignore** a camera whose photos have nothing to do with the dives, such as a phone that stayed on the boat. After **Apply**, each camera's offset is remembered for next time (**Settings › Remembered clock offsets**). A clock changed in the middle of the trip is another matter: run the days before and after the change separately, each with its own offset ([section 11](#11-troubleshooting)).

</details>

<details id="case-10" markdown="1">
<summary>Photos outside the dive's times, on the Lightroom selection path</summary>

They are attached to the chosen dive anyway: they get its data, its site and its collection, but no depth, temperature, time or clock offset. Step 3 lists them under **Outside the dive's times**, step 4 under **Good to know before applying**, and the summary counts them as photos without depth. Not meant for that dive? Remove them from the selection in Lightroom before **Apply**. On the **Entire catalog** path, **Include photos taken at the surface** does the same for photos taken just before or just after a dive: they get the dive data, the site, the clock offset and the collection, without depth.

</details>

<details id="case-11" markdown="1">
<summary>Undo</summary>

Whatever the options, **Edit › Undo Dive Lens** in Lightroom takes back everything one **Apply** wrote, GPS and altitude included: once on Mac; on Windows, twice when GPS or altitude were written, once otherwise ([section 8](#8-undo)).

</details>

---

## 5. What is written

**Each option ticked at step 4 writes its own part on the photos, and nothing else.**

![Lightroom Classic after Dive Lens: the collections by dive on the left, the dive fields and the location on the right](../images/site/en/lightroom.jpg)

### What each option writes

<div class="cards" markdown="1">
<div class="card" markdown="1">

**Dive details**

On each photo:

- dive number, start, end and duration;
- max depth, min and max temperatures, rating;
- the dive application the data come from.

On the photos taken during a dive that has a profile:

- the photo's depth, temperature and time into the dive.

</div>
<div class="card" markdown="1">

**Site details**

In Lightroom's standard fields:

- country, city and location;
- GPS position.

</div>
<div class="card" markdown="1">

**Create collections**

- One collection per dive.
- Named **"\<dive number> - \<site>"**.
- Filed in the **Dive Lens** collection set; the place can be changed in Settings.

</div>
</div>

<details markdown="1">
<summary>Depth, temperature, time and clock offset in detail</summary>

- The depth, temperature and time into the dive are estimated between the two profile points around the moment of the photo.
- The clock offset applied is written too:
  - **Entire catalog**: on every photo placed in a dive;
  - **Lightroom selection**: on the photos taken during the dive, when it has a profile.

</details>

<details markdown="1">
<summary>The names of the collections: special cases</summary>

- A dive without a site is named "\<dive number> - \<Unknown site>", in Dive Lens's language.
- A dive without a number gets its start date and time in place of the number, also when it has no site.
- A collection already created under another name stays as it is: a new one is created beside it.

</details>

### On both paths

- **The photo's time.** It is its original capture time, so a TIFF that came back from Photoshop is matched like its original.
- **What the site does not have.** A site without country, city or GPS leaves the values already on the photo untouched: a GPS position from a phone stays.
- **What the dive does not have.** A value the dive does not have (temperature, rating…) clears the old Dive Lens value on the photo, so the fields always describe a single dive.
- **Dive details unticked.** Dive Lens does not touch the dive fields at all; the photos are still attached to the dives for the site and the collections.
- **Units.** The units chosen in Settings apply to the values written. Photos already tagged keep the units in use when they were written.

### Depending on the path

<details markdown="1">
<summary>Entire catalog</summary>

- **Photos written.** Only the photos placed in a dive, in the dive or in the surface margin. Ignored cameras and photos outside the dives are not touched.
- **In the surface margin.** The photo gets the dive data, the location and the clock offset, without per-photo data.
- **Between two dives.** A photo that would fall in two dives goes to the closer one.
- **Running a group of dives again.** It only adds: photos already filed stay where they are (correct them by hand if needed), and photos found again get their values rewritten.
- **A profile that cannot be read.** It stops **Apply** when photos were taken during that dive: nothing is written.

</details>

<details markdown="1">
<summary>Lightroom selection</summary>

- **Photos written.** Every photo selected at the moment of the click.
- **Outside the dive's times.** The photo gets the dive data and the location, without per-photo data or clock offset.
- **A photo that already carries a different dive** (with **Dive details**):
  - it loses that dive's own values: depth, temperature, time into the dive and clock offset;
  - they are replaced by the new ones when the photo was taken during the new dive;
  - its GPS altitude follows [section 6](#6-depth-in-the-gps-altitude);
  - it stays in the collection of its old dive: move it yourself if needed.
- **A photo that already carries the same dive.** Its per-photo data are rewritten when it was taken during the dive, with the offset shown; the other photos keep theirs.
- **The selection changes just as you click**, while per-photo data are written: nothing is written. "The selection changed in Lightroom. Nothing was written: check the per-photo data, then apply again."
- **A profile that cannot be read.** It never blocks: the dive data are written without per-photo data.

</details>

<details markdown="1">
<summary>The clock offsets remembered after "Apply"</summary>

Dive Lens remembers the offset of each camera for next time, on both paths:

- **Entire catalog**: the cameras with a photo placed in a dive;
- **Lightroom selection**: the cameras with a photo taken during the dive, when per-photo data are written.

</details>

---

## 6. Depth in the GPS altitude

The option **Copy depth to GPS altitude** sits at step 4, under **Dive details**. It is unticked on every run: tick it each time you want it. Four things to know:

<blockquote class="warning" markdown="1">

**Mind the altitude already there.** The option is unticked by default. Ticked, it replaces the GPS altitude already on the photos that get a depth.

</blockquote>

- The Dive Lens **Depth** field only exists in Lightroom: it is not written into the photo file, and is lost on export. Dive Lens always fills it.
- The GPS altitude travels with exported photos and shows in other software. With the option ticked, Dive Lens also writes each photo's depth there, as a negative altitude.
- Dive Lens always writes the GPS altitude in metres, the field's standard, whatever the units chosen in Settings. With depths in feet, the same photo shows 60 ft in the Dive Lens **Depth** field, while its GPS altitude is in metres (18.3 m below sea level): this is expected.
- The copy replaces a GPS altitude already on the photo; **Edit › Undo** in Lightroom brings it back. Photos without a depth keep theirs.

And the rules that follow:

- Only the photos that get a depth get an altitude: not those in the surface margin, outside the dive's times, or in a dive without a profile.
- Leaving the option unticked on a later run does not clear the altitudes already copied, with two exceptions:
  - on the **Entire catalog** path, a photo found again without a depth (now in the surface margin, or in a dive without a profile) loses the altitude Dive Lens copied there;
  - a photo attached to another dive without a new altitude loses the one Dive Lens copied from its old depth.
- Dive Lens only clears an altitude it wrote itself: an altitude from the camera, or one you set or changed yourself, stays.
- With **Dive details** unticked, no altitude is written or cleared.

---

## 7. Location only, and photos outside the dives

On the **Entire catalog** path, photos taken outside any dive (on the boat, on the beach, while snorkelling) get nothing: step 3 shows them under **Outside the dives**, and so do the summary and **Good to know before applying**.

To give them a location, or to attach them to a dive anyway:

1. Select them in Lightroom, then **Library › Plug-in Extras › Open Dive Lens…** and choose the **Lightroom selection** card.
2. At step 2:
   - to attach them to a dive anyway, choose the dive: they get its data and its location, without depth;
   - to give them only a location, choose **No dive — location only**.

With **No dive — location only**, step 3 is skipped. At step 4, only **Site details** acts: **Dive details** and **Create collections** are greyed, and the site is **Other site…**. Choose the site by country › location › site, adjust its GPS if needed, then **Apply to N photos**. Only the country, city, location and GPS are written: no dive field and no collection.

---

## 8. Undo

**Edit › Undo** in Lightroom reverts everything one **Apply** wrote, GPS and altitude included, on both paths. Lightroom's Edit menu names it **Undo Dive Lens**.

**How many times?**

- On Mac, choose it once.
- On Windows, choose it twice when GPS or altitude were written (the first takes back the GPS and altitude, the second the rest), once otherwise: the Summary says which.

- A collection created by **Apply** goes away with it; photos added to an existing collection leave it.
- **The first time**, when the collection set (**Dive Lens** by default) does not exist yet, Dive Lens creates it just before writing. If it is still there, empty, after the Undo, a second **Undo Dive Lens** removes it, or delete it in Lightroom. If the write is refused after the set was created, the empty set stays: undo it, or delete it in Lightroom.
- If Lightroom did not let Dive Lens write the GPS and altitude, everything else is written and Dive Lens says so: choose **Edit › Undo Dive Lens** in Lightroom first, then apply again.

---

## 9. Settings

The gear at the top opens Settings, as does **Help › Plug-in Extras › Dive Lens Settings…** in Lightroom. They take the whole window. **Back** returns to the journey, at the step where you were, with your choices; if the dive log changed meanwhile, the journey starts again at step 1. The gear is greyed while Dive Lens writes to Lightroom.

Every change is saved at once.

<details markdown="1">
<summary>Dive log</summary>

- **Application**: MacDive, Subsurface or BlueDive. Only the applications available on your system are offered: on Windows, Subsurface. The application is changed only here, never from the journey.
- **MacDive database** / **Subsurface log** / **BlueDive database**: the standard location is used unless you choose another. A Subsurface log is either a file (.xml or .ssrf) or the folder of its git storage (cloud storage keeps one on your computer). A dive imported on the iPhone only appears in Dive Lens once BlueDive is up to date on the Mac. Under the location, Dive Lens shows whether the log is valid and how many dives and sites it holds. The dive count is that of the dives shown (the chosen diver's, and those without a diver; every dive of the log until a diver is chosen); the sites are those of the whole log.
- Each application keeps its own location: switching from one to the other and back finds yours again.
- **Diver** (MacDive and BlueDive): "Dive Lens shows one diver's dives at a time. Dives without a diver stay visible." A list when the log holds several divers, the name alone when it holds one, no row when it holds none. Only divers who have dives are offered. Until you choose, the row reads **Choose…** and the dive count is that of the whole log. The choice is remembered for each application.
- **One dive log at a time.** Changing the application, the log or the diver starts the journey again at step 1, with nothing chosen: no dive ticked or chosen, clocks and options forgotten. This holds however the log changes: here, by importing settings, from the screen shown when the dive log cannot be read, or when Dive Lens takes over the previous plug-in's settings on connecting to Lightroom (section 1).
- While Dive Lens is writing to Lightroom, the dive log cannot change: **Application**, **Diver**, **Choose…** (or **Choose a file…** / **Choose a folder…**), **Standard location**, **Import…** and **Replace** are greyed, with the note "Writing to Lightroom: the dive log can be changed once the write is done."

</details>

<details markdown="1">
<summary>Display</summary>

- **Language**: the system's by default. The menus and fields inside Lightroom follow Lightroom's language.
- **Appearance**: Automatic follows the system's light or dark mode; Light and Dark override it.
- **Guided tours**: **Show them again** makes the tours of the five steps start by themselves again, the next time you reach each step. The button is greyed while no tour has been seen.
- **Depth** and **Temperature**: **As MacDive** / **As Subsurface** / **As BlueDive** (the units chosen in that application), or forced to metres / feet and °C / °F. They apply in the app and to the values written on photos. The GPS altitude is always in metres (section 6).

</details>

<details markdown="1">
<summary>Collections</summary>

- **Place in**: the catalog root or an existing collection set (Lightroom must be connected to browse them). This is where the **Create collections** option of step 4 puts the collections.
- **Group in the set**: "Dive Lens" by default, created when needed; leave it empty to put the collections straight in the place above. A preview shows the resulting path. Collections already created stay where they are.
- If the set chosen in **Place in** is no longer in the catalog, step 4 says so while **Create collections** is ticked, and **Apply** stays greyed until you choose another place here.

</details>

<details markdown="1">
<summary>Remembered clock offsets</summary>

- Under the title, "Kept for each camera after Apply and offered again at the Clocks step, for \<application>." The list shows the cameras whose offset is remembered for the dive application chosen above, sorted by name as at step 3. Each line gives the camera's name as on its card at step 3 (its model, or "Unknown camera"), with "no. \<serial number>" under it when the photos give one; on the right, its offset as on the card (for example "+04:00", "+00:00" or "−00:30"), and **Forget**. With none: "No clock offset remembered."
- **Forget** removes that camera's offset at once, without asking, and its line goes. The next time, step 3 starts its card at +00:00, without **remembered offset**; **Suggest** finds the offset again. The other cameras, and the offsets kept for the other dive applications, stay.
- Nothing changes in Lightroom: the clock offset already written on photos stays.
- Forgotten during a journey, on either path: back from Settings, the camera is no longer shown as remembered. If its card at step 3 still carried the **remembered offset** label, it goes back to +00:00, as a new search would show it; an offset you set by hand stays as it is, and so does one found with **Suggest**, unless it equals the remembered offset (the card then still shows the label). The label goes, and so does "with the remembered offset of…" under **Covers the selection** at step 2. The counts and **Covers the selection** follow the offset the card now shows, and **Apply** writes and remembers only what the cards show.

</details>

<details markdown="1">
<summary>Settings backup</summary>

- **Export or import**: to get your settings back on another computer, or after reinstalling.
- **Export…** saves them in a file, named "Dive Lens settings.json" unless you choose another name. The file holds: the dive application, the log location and the chosen diver's name for each one, language, appearance, units, where the collections go, the automatic check for updates and the log level. The clock offsets remembered for each camera and the guided tours already seen are not in it: they stay on this computer.
- **Import…** asks before changing anything: **Replace** puts the file's settings in place of every setting on this screen, **Cancel** leaves them as they are.
- If the file's dive log is not on this computer, Dive Lens says so and keeps its location until you choose the right one (**Choose…**, or **Choose a file…** / **Choose a folder…** for Subsurface). If the collection set chosen in **Place in** is not in this catalog, step 4 says so while **Create collections** is ticked: choose another place in Settings.
- A file from a Mac that uses MacDive or BlueDive, imported on Windows: Dive Lens uses Subsurface, the application available there, and keeps the location of MacDive or BlueDive: these settings, exported again and imported on a Mac, still use the same application there.
- A file that does not look like a Dive Lens settings file is refused, and nothing changes. A file exported by an earlier version of Dive Lens can still be imported; its "Copy depth to GPS altitude" setting is ignored, since the option is now at step 4.
- After an import, Dive Lens no longer takes over the previous plug-in's settings (section 1): the imported settings are the ones kept.

</details>

<details markdown="1">
<summary>Updates</summary>

- **Check automatically** (on by default): when Dive Lens starts, at most once a day, it looks on GitHub for a new version. Nothing is installed without your consent.
- **Check now** looks at once. Under **Dive Lens \<version>**, the line says whether your version is up to date and when it was last checked.
- When a new version exists, a banner at the top of the screen says so: **See** opens this section, **×** closes the banner until the next version. Here, **What's new** opens the version's page on GitHub, and **Install** installs it.
- **Install** downloads the new version, checks that it comes from Dive Lens (signature), replaces the app and the Lightroom part, then Dive Lens starts again. Not while Lightroom is being written to.
- Then **restart Lightroom**: it loads the new Dive Lens part only when it starts. Until then, Dive Lens shows "Restart Lightroom to finish updating Dive Lens.", and the status bar **Restart Lightroom**.
- On Windows, a copy installed with the zip then appears in **Settings › Apps › Installed apps**, where you had put it.
- If Dive Lens cannot change its folder, it offers **Download from GitHub**: then install the new version yourself (section 1).
- **Get beta versions** (off by default), under **Check automatically**: "Trial versions, before their release: they may contain errors. What a beta writes on your photos stays there if you go back to the stable version."
  - Off, Dive Lens offers only stable versions, as before. On, it offers the most recent published version, beta or stable: a beta is shown with its label ("Version 2.3.0-beta.1 available") and installs like any other version.
  - A stable version is always offered to those who have its beta (2.3.0 to a copy on 2.3.0-beta.2).
  - Unticking the box installs nothing: the beta stays until the next stable version, or until you go back.
- **Go back to the stable version**: on a beta, once a check has found it, this line appears (and again at the next launches) with a button, for example **Go back to 2.2.0**: "Installs Dive Lens 2.2.0 in place of this beta. Your settings are kept, except those 2.2.0 does not have yet."
  - It installs like an update, then restarts Dive Lens on Settings; **restart Lightroom** afterwards. It also unticks **Get beta versions**, otherwise the next check would offer the beta again.
  - Kept: your settings and the remembered clock offsets that the stable version knows. A setting added by the beta is forgotten once the stable version saves, and asked again when it comes back.
  - Not undone: what the beta wrote in the Lightroom catalog (fields, positions, collections). Only Lightroom's **Undo** removes it, right after the write.
- If a beta no longer starts, install the stable version over it, with the installer downloaded from GitHub (section 1).

</details>

<details markdown="1">
<summary>Diagnostics</summary>

- **Log level**: Normal or Detailed. Raise it only to report a problem.
- **Show log**: opens the folder with the two log files, the app's (`DiveLens App.log`) and the Lightroom plug-in's (`DiveLens.log`).

</details>

---

## 10. The Dive Lens fields in Lightroom

<div class="step-row" markdown="1">

In the **Library** module, open the **Metadata** panel and choose **Dive Lens** in its menu. The fields are in four groups:

- **Photo**: Depth, Temperature, Elapsed Time;
- **Dive**: Dive, Start Dive, End Dive, Duration, Max Depth, Temp. Low, Temp. High, Rating;
- **Site**: Lightroom's location, city, country and GPS, with the GPS altitude under the GPS;
- **Technical**: Clock Offset, Source.

The Dive Lens fields stay in the Lightroom catalog: they are not written into the photo files and do not travel with exports. Only the GPS position, the location fields and, if you choose it, the altitude do.

![Lightroom Classic's Metadata panel with the Dive Lens fields](../images/site/en/metadata.jpg)

</div>

---

## 11. Troubleshooting

### A dive has no photo

Check the camera clock at step 3: use **Suggest**, or set the difference by hand. If a camera clock or the dive computer's clock was changed during the trip, run the days before and after the change as two separate groups, each with its own offset: **Handle dive N separately** on the summary does this for the dives left without photos.

### "MacDive database not found"

The database may have moved, for example to iCloud: use **Locate the database…** or **Settings › Choose…**. If it is in iCloud, check that it is downloaded on this Mac.

### "macOS does not allow access to BlueDive"

On macOS 27, when Dive Lens first tries to read BlueDive, macOS refuses without asking you anything, and adds two BlueDive lines under Dive Lens in **System Settings › Privacy & Security › Files & Folders**: one for the database, one for BlueDive's settings, which give the **As BlueDive** units. The **Open System Settings** button opens that page. Turn on both, then reopen Dive Lens. With only the database's line on, units are metres and °C; you can force them in Settings. The permission is kept after Dive Lens is closed.

### Some BlueDive dives are missing

Dive Lens takes the time BlueDive shows, with the time zone BlueDive keeps for each dive. Dives imported before BlueDive kept it have none: their time would change with the Mac's, and Dive Lens does not show them. **Settings** tells how many there are, under the database location. Give them a time zone in BlueDive, **Settings › Data Management › Review Older Dive Times**, then reopen Dive Lens.

### "The dive log has changed…"

The dive log in use changed (in Settings, for example) while Dive Lens was working with the previous one, so the action was refused. After **Apply**, the orange notice reads "The dive log has changed. Nothing was written: start again." After an action that writes nothing (finding the photos, showing a profile), it reads "The dive log has changed: start again." It shows at step 1, under the steps, until you click **Close** or **Next**. Choose the dives again: they now come from the new log.

### Dive Lens is disabled after installing

Lightroom may show Dive Lens as disabled, in particular when a previous Dive Lens plug-in had been disabled before it was removed. In **File › Plug-in Manager…**, choose Dive Lens, click **Enable**, then **Done**. You only do this once.

### "Lightroom not connected"

Open Lightroom Classic, check in **File › Plug-in Manager** that Dive Lens is enabled, then choose **Library › Plug-in Extras › Open Dive Lens…** again.

### The app does not open (Mac)

If macOS says it cannot check the app, download Dive Lens again from its release page: published versions are signed and checked by Apple, and open without this message.

### Switching to another dive application

Nothing to migrate. Running a dive again finds its collection when the name "\<number> - \<site>" is the same; otherwise a new collection is created next to it. Clock offsets are remembered separately for each application.

### Reporting a problem

1. Set **Settings › Diagnostics › Log level** to **Detailed**.
2. Reproduce the problem.
3. Click **Show log**: the folder holds the two log files.
4. [Open an issue](https://github.com/Ventrilok/divelens/issues/new/choose) describing the problem.

- Do not attach the log files to the issue: the GitHub repository is public, and the logs contain your dive sites and file paths.
- If they are needed, you will be asked for them: send them only by e-mail to [divelens@querton.com](mailto:divelens@querton.com), with the issue number.

---

## 12. Privacy

- Your dive log is only read, never modified. MacDive, Subsurface or BlueDive can stay open meanwhile.
- Dive Lens sends no dive data anywhere. It goes on the Internet for two things only:
  - the site map: the map service (OpenFreeMap, OpenStreetMap data) receives the area of the map displayed, nothing else. Without Internet, the map is replaced by the message "Map unavailable without Internet.";
  - updates: GitHub receives the request for the latest version, and the download if you install, nothing else. With **Get beta versions** ticked, or on a beta, GitHub also receives the request for the list of published versions. **Settings › Updates › Check automatically** turns off the check at launch.
