// Settings › About, "Credits": libdivecomputer's licence asks for a visible
// notice; the people who helped are named exactly as the owner decided.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { LightroomStatus, Settings } from "../types";

vi.stubGlobal("navigator", { language: "en-GB" });
const { setLanguage } = await import("../i18n");
const { SettingsScreen } = await import("./SettingsScreen");

const settings: Settings = {
  version: 1,
  source: { kind: "subsurface", locations: {}, divers: {} },
  units: { depth: "source", temp: "source" },
  language: "system",
  appearance: "system",
  collections: { parent: [], group: "Dive Lens" },
  logLevel: "normal",
  diveSort: null,
  legacyImported: false,
  checkUpdates: true,
  betaUpdates: false,
};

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

describe("the credits in Settings › About", () => {
  it.each([
    [
      "en",
      "Credits",
      "libdivecomputer, by Jef Driesen: reads dive-computer data (LGPL 2.1 licence)",
      "BlueDive: Steve and Espen M., for their help",
      "German proofreading: Jochen R.",
    ],
    [
      "fr",
      "Crédits",
      "libdivecomputer, de Jef Driesen : lecture des données des ordinateurs de plongée (licence LGPL 2.1)",
      "BlueDive : Steve et Espen M., pour leur aide",
      "Relecture de l'allemand : Jochen R.",
    ],
    [
      "de",
      "Credits",
      "libdivecomputer, von Jef Driesen: liest die Daten der Tauchcomputer (Lizenz LGPL 2.1)",
      "BlueDive: Steve und Espen M., für ihre Hilfe",
      "Deutsches Korrekturlesen: Jochen R.",
    ],
  ] as const)("names the library and the people (%s)", (language, title, library, bluedive, german) => {
    setLanguage(language);
    const html = renderToStaticMarkup(
      <SettingsScreen
        settings={settings}
        logState={{ status: "loading" }}
        lr={offline}
        info={null}
        update={null}
        writing={false}
        error={null}
        onChange={() => {}}
        onForgotten={() => {}}
        onToursAgain={null}
        onBack={() => {}}
      />,
    ).replace(/&#x27;/g, "'");
    const link = '<button type="button" class="link">libdivecomputer</button>';
    const lines = [library.replace("libdivecomputer", link), bluedive, german].join("<br/>");
    expect(html).toContain(`<b>${title}</b><span>${lines}</span>`);
  });
});
