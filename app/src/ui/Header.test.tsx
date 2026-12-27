// The header's two buttons: the "?" and the Settings gear.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { setLanguage } from "../i18n";
import { Header } from "./Header";

const buttons = (helpDisabled: boolean) => {
  setLanguage("en");
  const html = renderToStaticMarkup(
    <Header onHelp={() => {}} helpDisabled={helpDisabled} helpRef={{ current: null }} onSettings={() => {}} settingsDisabled={false} inSettings={false} />,
  );
  return html.match(/<button[^>]*>/g) ?? [];
};

it("shows the \"?\" before the gear", () => {
  expect(buttons(false).map((b) => b.match(/aria-label="(.*?)"/)?.[1])).toEqual(["Help on this screen", "Settings"]);
});

it("greys the \"?\" alone when there is no tour to play", () => {
  expect(buttons(false).map((b) => b.includes("disabled"))).toEqual([false, false]);
  expect(buttons(true).map((b) => b.includes("disabled"))).toEqual([true, false]);
});
