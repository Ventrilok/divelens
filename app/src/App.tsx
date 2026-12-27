import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  appInfo,
  dismissUpdate,
  getSettings,
  initialScreen,
  lightroomStatus,
  lightroomWriting,
  loadDives,
  onLightroomStatus,
  onLightroomWriting,
  onLogChanged,
  onSettingsChanged,
  onShowScreen,
  onUpdateStatus,
  saveSeenTours,
  updateSettings,
  updateStatus,
} from "./api";
import { revertChange } from "./settings/save";
import { unitsInUse } from "./collections/collectionPlace";
import { latestOnly, logChangedNotice, logWatch, sameLogSetting } from "./diveLog";
import { profiles } from "./dives/profiles";
import { isReadyScreen, type Screen } from "./ui/screens";
import { Header } from "./ui/Header";
import { StatusBar } from "./ui/AppStatusBar";
import { lang, setLanguage, t, type Key } from "./i18n";
import { setAppearance } from "./ui/theme";
import { Journey } from "./journey/Journey";
import type { TourPlace } from "./journey/shell";
import { SettingsScreen, type LogState } from "./settings/SettingsScreen";
import { SourceError } from "./settings/SourceError";
import { WhichDiver } from "./settings/WhichDiver";
import { guideInsteadOfTour, openGuide } from "./tour/guide";
import { onScreen, Tour, toursWork } from "./tour/Tour";
import { bubblesOf, JOURNEY_TOURS, startsAlone, type Bubble, type TourScreen } from "./tour/tours";
import { UpdateBanner } from "./updates/UpdateBanner";
import { noticeVersion } from "./updates/updates";
import type { AppInfo, DiveLog, LightroomStatus, LoadError, Settings, SourceInfo, SourceKind, UpdateStatus } from "./types";
import "./App.css";

const offline: LightroomStatus = {
  connected: false,
  catalog: null,
  lightroomVersion: null,
  pluginVersion: null,
  selected: 0,
  catalogPhotos: null,
  selectionVersion: 0,
  selectionFrom: null,
  selectionTo: null,
  selectionCameras: [],
  coverFrom: null,
  coverTo: null,
  restartLightroom: false,
};

/** Between a step showing its content for the first time and its tour. */
const TOUR_DELAY_MS = 500;

function App({ initialSettings, initialToursSeen }: { initialSettings: Settings; initialToursSeen: string[] }) {
  // The journey, or Settings in its place (the journey stays mounted, hidden).
  const [screen, setScreen] = useState<Screen>("journey");
  // Why the journey started again (an action was refused: the dive log
  // changed). Shown once at step 1, until Close, leaving step 1, a menu or the gear.
  const [logNotice, setLogNotice] = useState<Key | null>(null);
  // "Open Dive Lens…", counted: each one brings the journey back to step 1.
  const [menu, setMenu] = useState(0);
  // Apply is writing in Lightroom (the journey says so at once, the back end
  // once the write reached it): no menu and no Settings leave the screen
  // meanwhile, so that the summary shows. Read by the menus' listener.
  const [journeyWriting, setJourneyWriting] = useState(false);
  const writingNow = useRef(false);

  // A Lightroom menu (or the Plug-in Manager, or an update): the journey at
  // step 1 with its choices kept, or Settings. Dropped while writing, as before.
  const open = useCallback((s: Screen) => {
    if (writingNow.current) return;
    setLogNotice(null);
    if (s === "journey") setMenu((n) => n + 1);
    setScreen(s);
  }, []);
  // The gear (or the update notice): Settings in place of the journey.
  const openSettings = useCallback(() => {
    if (writingNow.current) return;
    setLogNotice(null);
    setScreen("settings");
  }, []);
  // "Back": the journey, at the step it was on, with its choices.
  const closeSettings = useCallback(() => setScreen("journey"), []);
  // The cameras whose remembered clock offset Settings forgot, in order: the
  // journey no longer shows them as remembered.
  const [forgotten, setForgotten] = useState<string[]>([]);
  const onForgotten = useCallback((key: string) => setForgotten((keys) => [...keys, key]), []);
  const [state, setState] = useState<LogState>({ status: "loading" });
  const [settings, setSettings] = useState<Settings>(initialSettings);
  // What the settings file holds: the screen may show a change not saved yet.
  const savedSettings = useRef(initialSettings);
  const showSaved = useCallback((s: Settings) => {
    savedSettings.current = s;
    setSettings(s);
  }, []);
  // Why the last change of settings was not made (a ChangeError), or null.
  const [saveError, setSaveError] = useState<unknown>(null);
  const [info, setInfo] = useState<AppInfo | null>(null);

  // Each read of the dive log forgets the profiles shown so far, and only the
  // latest read counts: a slow read of the previous log never replaces it.
  // A read showing another log than the previous one (application in use,
  // location and diver chosen, as the back end checks them), even one that
  // fails, starts the journey again at step 1 with nothing chosen. The journey
  // keeps the last log that loaded while another read is under way.
  const reads = useMemo(latestOnly, []);
  const [otherLog] = useState(logWatch);
  const [logChanges, setLogChanges] = useState(0);
  const [lastLog, setLastLog] = useState<DiveLog | null>(null);
  const load = useCallback(() => {
    profiles.clear();
    setState({ status: "loading" });
    const show = (next: LogState, source: SourceInfo | undefined) => {
      if (source && otherLog(source)) setLogChanges((n) => n + 1);
      if (next.status === "ok") setLastLog(next.log);
      setState(next);
    };
    reads(
      loadDives(),
      (log) => show({ status: "ok", log }, log.source),
      (error) => {
        const failure = error as LoadError;
        show({ status: "error", failure }, failure?.source);
      },
    );
  }, [reads, otherLog]);

  // The dive log is read again whenever the application, its location or its
  // diver changes, whichever way (Settings, the dive-log error screen, the
  // choice of a diver, an import, the previous plugin's settings taken over).
  // A change of another application's location or diver only reads nothing:
  // the log in use stays on screen, and so do the flows.
  const source = settings.source;
  const sourceKey = JSON.stringify(source);
  const readFor = useRef(source);
  const kindInUse = useRef<SourceKind | null>(null);
  kindInUse.current =
    state.status === "ok" ? state.log.source.kind : state.status === "error" ? (state.failure.source?.kind ?? null) : null;
  useEffect(() => {
    const before = readFor.current;
    readFor.current = source;
    if (before !== source && kindInUse.current && sameLogSetting(before, source, kindInUse.current)) return;
    load();
  }, [load, sourceKey]);

  // The back end refused an action on a dive log that is no longer the
  // configured one: read the log and the settings again, and say why at step 1,
  // where the journey starts again.
  useEffect(() => {
    onLogChanged((applied) => {
      setLogNotice((current) => logChangedNotice(current, applied));
      load();
      getSettings().then(showSaved);
    });
  }, [load]);
  const notice = logNotice && t(logNotice);
  const dismissNotice = useCallback(() => setLogNotice(null), []);

  // While Lightroom is being written to, the dive log cannot change. Events
  // win over the first answer, which may arrive after one of them.
  const [writing, setWriting] = useState(false);
  useEffect(() => {
    let heard = false;
    const stop = onLightroomWriting((on) => {
      heard = true;
      setWriting(on);
    });
    lightroomWriting().then((on) => {
      if (!heard) setWriting(on);
    });
    return () => {
      stop.then((f) => f());
    };
  }, []);
  writingNow.current = writing || journeyWriting;

  // Settings changed elsewhere (back end) reach this window too.
  useEffect(() => {
    appInfo().then(setInfo);
    const stop = onSettingsChanged(showSaved);
    return () => {
      stop.then((f) => f());
    };
  }, []);

  // The language changes at once: every string and format follows.
  setLanguage(settings.language);
  // So does the appearance (after the render: the map redraws itself).
  useEffect(() => setAppearance(settings.appearance), [settings.appearance]);

  const change = useCallback((patch: Partial<Settings>) => {
    // Shown at once (a new dive log is read once its location or its diver is
    // saved, not before); if saving fails, the last saved value comes back.
    if (!patch.source) setSettings((s) => ({ ...s, ...patch }));
    updateSettings(patch)
      .then((s) => {
        showSaved(s);
        setSaveError(null);
      })
      .catch((e: unknown) => {
        setSettings((s) => revertChange(s, patch, savedSettings.current));
        setSaveError(e);
      });
  }, [showSaved]);

  // Lightroom link: current state, then live updates; menus choose the screen.
  const [lr, setLr] = useState<LightroomStatus>(offline);
  useEffect(() => {
    const go = (s: string | null) => s && isReadyScreen(s) && open(s);
    initialScreen().then(go);
    lightroomStatus().then(setLr);
    const stops = [onLightroomStatus(setLr), onShowScreen(go)];
    return () => stops.forEach((p) => p.then((stop) => stop()));
  }, [open]);

  // Updates (spec F13): where they stand, then live changes.
  const [update, setUpdate] = useState<UpdateStatus | null>(null);
  useEffect(() => {
    let heard = false;
    const stop = onUpdateStatus((u) => {
      heard = true;
      setUpdate(u);
    });
    updateStatus().then((u) => {
      if (!heard) setUpdate(u);
    });
    return () => {
      stop.then((f) => f());
    };
  }, []);
  // The notice of a new version shows above the other screens; Settings
  // tells it in its Updates section.
  const newVersion = screen === "settings" ? null : noticeVersion(update);

  // Units in use: the dive application's unless forced in Settings.
  const journeyLog = useMemo(
    () => lastLog && { ...lastLog, units: unitsInUse(settings.units, lastLog.sourceUnits) },
    [lastLog, settings.units],
  );
  // The log the status bar names: the one read, once it is (the journey's then).
  const log = state.status === "ok" ? journeyLog : null;

  // The guided tours. The screen shown: Settings, or the journey's step while
  // the journey is not hidden; null for the others, which have no tour:
  // there, the "?" opens the user guide.
  const journeyShows = screen === "journey" && state.status === "ok" && !state.log.chooseDiver;
  const [place, setPlace] = useState<TourPlace | null>(null);
  const here: TourScreen | null = screen === "settings" ? "settings" : journeyShows && place ? place.screen : null;
  const ready = place?.ready ?? false;
  const guide = guideInsteadOfTour({
    here,
    logFailed: state.status === "error",
    chooseDiver: state.status === "ok" && state.log.chooseDiver,
    toursWork,
  });
  const [toursSeen, setToursSeen] = useState(initialToursSeen);
  const [tour, setTour] = useState<{ screen: TourScreen; bubbles: Bubble[] } | null>(null);
  const helpButton = useRef<HTMLButtonElement>(null);
  // The visit under way: a tour is offered once in it, whatever comes and goes on the screen.
  const visit = useRef<{ screen: TourScreen | null; offered: boolean }>({ screen: null, offered: false });
  const playTour = () => {
    if (!here) return;
    // An open filter panel closes, as on any click outside it.
    document.dispatchEvent(new MouseEvent("mousedown"));
    const bubbles = onScreen(bubblesOf(here, place?.path ?? null));
    if (bubbles.length === 0) return;
    visit.current.offered = true;
    setTour({ screen: here, bubbles });
  };
  useEffect(() => {
    if (visit.current.screen !== here) {
      // The screen changed under the tour: closed, not seen.
      visit.current = { screen: here, offered: false };
      setTour(null);
    }
    if (!toursWork || !startsAlone({ screen: here, ready, seen: toursSeen, offered: visit.current.offered })) return;
    // The diver sees the screen first. Meanwhile, the "?" may have played the tour, or Apply been clicked.
    const wait = setTimeout(() => {
      if (!visit.current.offered && !writingNow.current) playTour();
    }, TOUR_DELAY_MS);
    return () => clearTimeout(wait);
  }, [here, ready, toursSeen]);
  const keepSeen = (seen: string[]) => {
    setToursSeen(seen);
    saveSeenTours(seen).catch((e: unknown) => console.error("tours seen not saved", e));
  };
  const closeTour = (seen: readonly TourScreen[]) => {
    setTour(null);
    const all = [...new Set([...toursSeen, ...seen])];
    if (all.length > toursSeen.length) keepSeen(all);
  };

  // A change of language shows every text again in the new one; the journey
  // is not mounted again, so that it keeps its step and its choices (spec F2).
  return (
    <div className="app">
      <Header
        key={`header-${lang}`}
        onHelp={guide ? () => openGuide(guide) : playTour}
        helpDisabled={writing || journeyWriting || (here ? here !== "settings" && place!.empty : !guide)}
        helpRef={helpButton}
        onSettings={() => (screen === "settings" ? closeSettings() : openSettings())}
        settingsDisabled={writing || journeyWriting}
        inSettings={screen === "settings"}
      />
      <div className="content">
        <UpdateBanner
          key={`update-${lang}`}
          version={newVersion}
          restartLightroom={lr.restartLightroom}
          onSee={openSettings}
          onClose={(version) => dismissUpdate(version)}
        />
        {screen === "settings" && (
          <SettingsScreen
            key={`settings-${lang}`}
            settings={settings}
            logState={state}
            lr={lr}
            info={info}
            update={update}
            writing={writing}
            error={saveError}
            onChange={change}
            onForgotten={onForgotten}
            onToursAgain={toursSeen.length > 0 ? () => keepSeen([]) : null}
            onBack={closeSettings}
          />
        )}
        {screen === "journey" && state.status === "loading" && (
          <main key={`loading-${lang}`} className="screen screen-center">
            <p className="muted">{t("dives.loading")}</p>
          </main>
        )}
        {screen === "journey" && state.status === "error" && (
          <SourceError key={`error-${lang}`} failure={state.failure} onRetry={load} />
        )}
        {screen === "journey" && state.status === "ok" && state.log.chooseDiver && (
          <WhichDiver key={`diver-${lang}`} log={state.log} source={settings.source} />
        )}
        {/* Hidden, not unmounted, while Settings show, the log is read again or "Which diver?" shows. Choices survive Settings and a new read of the same log. */}
        {journeyLog && (
          <div className="journey" hidden={!journeyShows}>
            <Journey
              log={journeyLog}
              lr={lr}
              settings={settings}
              os={info?.os ?? ""}
              notice={notice}
              onDismissNotice={dismissNotice}
              onOpenSettings={openSettings}
              onWriting={setJourneyWriting}
              onPlace={setPlace}
              menu={menu}
              logChanges={logChanges}
              forgotten={forgotten}
            />
          </div>
        )}
      </div>
      <StatusBar key={`status-${lang}`} lr={lr} log={log} />
      {tour && tour.screen === here && (
        <Tour
          key={here}
          bubbles={tour.bubbles}
          returnFocus={helpButton}
          onSkip={() => closeTour(JOURNEY_TOURS)}
          onDone={() => closeTour(here === "settings" ? [] : [here])}
          onGuide={() => openGuide(here)}
          onClosed={() => setTour(null)}
        />
      )}
    </div>
  );
}

export default App;
