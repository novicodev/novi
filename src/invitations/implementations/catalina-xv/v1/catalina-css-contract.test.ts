import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./catalina.css", import.meta.url), "utf8");

describe("Catalina CSS theme contract", () => {
  it("uses runtime token names and keeps the implementation scoped", () => {
    expect(css).not.toMatch(/--inv-color-(accent|muted)/);
    expect(css).toContain(".invitation-catalina-xv-v1");
    expect(css).toContain("color: var(--inv-text)");
    expect(css).toContain("background: var(--inv-surface)");
  });
});
