// The map's tiles and marker for each theme (spec F4, "Détails de la carte"):
// OpenFreeMap's blue-grey "Fiord" in dark, its light "Positron" in light; the
// marker in the accent the theme uses for an icon.
import type { Theme } from "../ui/theme";

const STYLES = "https://tiles.openfreemap.org/styles/";

export function mapLook(theme: Theme): { style: string; marker: string } {
  return theme === "light"
    ? { style: `${STYLES}positron`, marker: "#1d7480" }
    : { style: `${STYLES}fiord`, marker: "#69b7bf" };
}
