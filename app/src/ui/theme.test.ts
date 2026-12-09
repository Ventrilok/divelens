import { describe, expect, it } from "vitest";
import { resolveTheme } from "./theme";

describe("the theme shown", () => {
  it("follows the system when automatic", () => {
    expect(resolveTheme("system", true)).toBe("light");
    expect(resolveTheme("system", false)).toBe("dark");
  });
  it("is the one chosen otherwise, whatever the system", () => {
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("dark", true)).toBe("dark");
  });
});
