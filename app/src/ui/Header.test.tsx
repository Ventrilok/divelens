// The header's three buttons: the guided tour, the user guide ("?") and the Settings gear.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { setLanguage } from "../i18n";
import { Header } from "./Header";

const buttons = (tourDisabled: boolean, onGuide: (() => void) | null = () => {}) => {
  setLanguage("en");
  const html = renderToStaticMarkup(
    <Header onTour={() => {}} tourDisabled={tourDisabled} tourRef={{ current: null }} onGuide={onGuide} onSettings={() => {}} settingsDisabled={false} inSettings={false} />,
  );
  return html.match(/<button[^>]*>/g) ?? [];
};

it("shows the tour, the guide, then the gear", () => {
  expect(buttons(false).map((b) => b.match(/aria-label="(.*?)"/)?.[1])).toEqual(["Guided tour of this screen", "User guide, on GitHub", "Settings"]);
});

it("greys the tour alone when there is none to play, and the guide alone when it has no section to open", () => {
  expect(buttons(false).map((b) => b.includes("disabled"))).toEqual([false, false, false]);
  expect(buttons(true).map((b) => b.includes("disabled"))).toEqual([true, false, false]);
  expect(buttons(false, null).map((b) => b.includes("disabled"))).toEqual([false, true, false]);
});
