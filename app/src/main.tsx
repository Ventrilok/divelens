import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter";
import { diveApps, getSettings, seenTours } from "./api";
import App from "./App";
import { setLanguage } from "./i18n";
import { setApps } from "./sourceText";
import { setAppearance } from "./ui/theme";

// The system's light or dark mode until the settings are read: no dark flash
// before a light first screen.
setAppearance("system");

// Settings, dive applications and tours seen first: the very first screen is
// already in the chosen language, with the texts of the application in use,
// and no tour already seen flashes. Without the applications (never
// expected), the screens still show.
const apps = diveApps().catch((e: unknown) => {
  console.error("dive applications not listed", e);
  return [];
});
Promise.all([getSettings(), apps, seenTours()]).then(([settings, list, toursSeen]) => {
  setLanguage(settings.language);
  setAppearance(settings.appearance);
  setApps(list);
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <App initialSettings={settings} initialToursSeen={toursSeen} />
    </React.StrictMode>,
  );
});
