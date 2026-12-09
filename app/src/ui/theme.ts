// The interface's look (spec F2, "Appearance"): light or dark, chosen in
// Settings or following the system's mode, live. The stylesheet reads the
// theme from <html data-theme>; the window's title bar, the open lists of
// the dropdowns and the file dialogs follow it through the window's theme.

import { useSyncExternalStore } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { Appearance } from "../types";

export type Theme = "light" | "dark";

/** The theme shown for a choice, `systemLight` telling the system's mode. */
export function resolveTheme(choice: Appearance, systemLight: boolean): Theme {
  if (choice === "system") return systemLight ? "light" : "dark";
  return choice;
}

let choice: Appearance | null = null;
let theme: Theme = "dark";
let systemQuery: MediaQueryList | null = null;
const listeners = new Set<() => void>();

function show(): void {
  const next = resolveTheme(choice ?? "system", systemQuery?.matches ?? false);
  const root = document.documentElement;
  if (next === theme && root.dataset.theme === next) return;
  theme = next;
  root.dataset.theme = next;
  for (const listener of listeners) listener();
}

/** Shows the theme of `next` at once, and follows the system's mode while it is "system". */
export function setAppearance(next: Appearance): void {
  if (next === choice) return;
  choice = next;
  if (!systemQuery) {
    systemQuery = window.matchMedia("(prefers-color-scheme: light)");
    systemQuery.addEventListener("change", show);
  }
  show();
  // Forced, the window's theme also forces the system's mode the page sees;
  // back to "system", the page hears the system's mode again (a change event).
  getCurrentWindow()
    .setTheme(next === "system" ? null : next)
    .catch((e: unknown) => console.error("window theme not set", e));
}

/** The theme shown now. */
export const currentTheme = (): Theme => theme;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The theme shown, for a component that draws outside the stylesheet (the map). */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme);
}
