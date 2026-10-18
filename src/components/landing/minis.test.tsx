import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  MiniEditorial,
  MiniXV,
  MiniPhoto,
  MiniMinimal,
  MiniEditorialBautismo,
  MiniXVCumple,
} from "./minis";

/**
 * Mini invitation compositions (public-landing R5 minis constraint).
 * Each universe is an individual component so a crossfade layer can hold
 * ONE mini per slot (moodboard geometry) instead of a stacked column.
 * Zero imports from src/invitations/legacy/templates/** and zero coupling to InvitationConfig.
 */
function text(html: string): string {
  return html.replace(/<[^>]+>/g, "");
}

describe("Mini invitations (R5)", () => {
  it("exposes the four universe compositions as individual components", () => {
    expect(text(renderToStaticMarkup(<MiniEditorial />))).toContain("Andrés");
    expect(text(renderToStaticMarkup(<MiniXV />))).toContain("SOFÍA");
    expect(text(renderToStaticMarkup(<MiniPhoto />))).toContain("Camila");
    expect(text(renderToStaticMarkup(<MiniMinimal />))).toContain("Jazz night");
  });

  it("keeps each universe scoped to its own .inv-* card", () => {
    expect(renderToStaticMarkup(<MiniEditorial />)).toContain("inv-editorial");
    expect(renderToStaticMarkup(<MiniXV />)).toContain("inv-xv");
    expect(renderToStaticMarkup(<MiniPhoto />)).toContain("inv-photo");
    expect(renderToStaticMarkup(<MiniMinimal />)).toContain("inv-min");
  });

  it("ships Layer-B variants for the second crossfade set (moodboard)", () => {
    const bautismo = text(renderToStaticMarkup(<MiniEditorialBautismo />));
    expect(bautismo).toContain("Bautismo");
    expect(bautismo).toContain("Emma");
    const cumple = text(renderToStaticMarkup(<MiniXVCumple />));
    expect(cumple).toContain("Cumple 40");
    expect(cumple).toContain("MARTÍN");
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