import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MiniInvitations } from "./minis";

/**
 * MiniInvitations (public-landing R5 minis constraint).
 * Four presentational universe compositions, hand-built — zero imports
 * from src/templates/** and zero coupling to InvitationConfig.
 */
describe("MiniInvitations (R5)", () => {
  it("renders the four universe compositions", () => {
    const html = renderToStaticMarkup(<MiniInvitations />);
    expect(html).toContain("inv-editorial");
    expect(html).toContain("inv-xv");
    expect(html).toContain("inv-photo");
    expect(html).toContain("inv-min");
  });

  it("does not import from the templates registry", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const src = readFileSync(
      join(process.cwd(), "src/components/landing/minis.tsx"),
      "utf8"
    );
    expect(src).not.toMatch(/from\s+["'].*\/templates/);
    expect(src).not.toContain("InvitationConfig");
  });
});
