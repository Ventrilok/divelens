// A bubble as the diver reads it: its buttons, its rank and what a screen
// reader says. The dialog around it needs a real window.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { setLanguage } from "../i18n";
import { BubbleCard } from "./Tour";
import { bubblesOf } from "./tours";

beforeEach(() => setLanguage("en"));

const card = (i: number, total = 4) =>
  renderToStaticMarkup(
    <BubbleCard bubble={bubblesOf("scope", null)[i]} rank={i + 1} total={total} onSkip={() => {}} onBack={() => {}} onNext={() => {}} onDone={() => {}} onGuide={() => {}} />,
  );
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => m[1]);

describe("BubbleCard", () => {
  it("first: Skip and Next", () => {
    expect(buttons(card(0))).toEqual(["Skip", "Next"]);
  });
  it("in the middle: Skip, Back and Next", () => {
    expect(buttons(card(1))).toEqual(["Skip", "Back", "Next"]);
  });
  it("last: the guide, Back and Done", () => {
    expect(buttons(card(3))).toEqual(["The whole guide on GitHub", "Back", "Done"]);
  });
  it("alone: the guide and Done", () => {
    expect(buttons(card(0, 1))).toEqual(["The whole guide on GitHub", "Done"]);
  });
  it("says its title, its text and its rank, again on each bubble", () => {
    const html = card(1);
    expect(html).toContain('<h3 id="tour-title">For a trip</h3>');
    expect(html).toMatch(/<p id="tour-text">Dive Lens finds/);
    expect(html).toMatch(/id="tour-rank"[^>]*>2 of 4</);
    expect(html.match(/aria-live="polite"/g)).toHaveLength(2);
  });
  it("in French", () => {
    setLanguage("fr");
    expect(buttons(card(1))).toEqual(["Passer", "Précédent", "Suivant"]);
    expect(card(3)).toContain("4 sur 4");
    expect(buttons(card(3))).toEqual(["Tout le guide sur GitHub", "Précédent", "Terminé"]);
  });
});
