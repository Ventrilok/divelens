import { describe, expect, it } from "vitest";
import { mapLook } from "./mapLook";

describe("the map's look", () => {
  it("is dark blue-grey with the accent cyan marker in dark", () => {
    expect(mapLook("dark")).toEqual({ style: "https://tiles.openfreemap.org/styles/fiord", marker: "#69b7bf" });
  });
  it("is light with a deeper teal marker in light", () => {
    expect(mapLook("light")).toEqual({ style: "https://tiles.openfreemap.org/styles/positron", marker: "#1d7480" });
  });
});
