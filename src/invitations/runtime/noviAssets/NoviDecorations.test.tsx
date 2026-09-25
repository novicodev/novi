import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DesignConfig } from "../invitationConfigV1";
import { NoviDecorations } from "./NoviDecorations";

const decorations: DesignConfig["decorations"] = [
  { assetKey: "gardenia-corners-v1", placement: "hero-corners" },
  { assetKey: "champagne-arc-divider-v1", placement: "section-divider" },
];

describe("NoviDecorations", () => {
  it("renders package catalog media as decorative and non-interactive", () => {
    const markup = renderToStaticMarkup(
      <NoviDecorations decorations={decorations} placement="hero-corners" />,
    );

    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('alt=""');
    expect(markup).toContain('/novi-assets/v1/gardenia-corners.png');
    expect(markup).not.toContain("tabindex");
  });

  it("omits a stale or missing catalog key without leaving a wrapper", () => {
    const markup = renderToStaticMarkup(
      <NoviDecorations
        decorations={[{ assetKey: "removed-v1", placement: "hero-corners" }] as unknown as DesignConfig["decorations"]}
        placement="hero-corners"
      />,
    );

    expect(markup).toBe("");
  });

  it("owns responsive placement and pointer-event safety in renderer CSS", () => {
    const css = readFileSync(new URL("./novi-decorations.css", import.meta.url), "utf8");

    expect(css).toContain("pointer-events: none");
    expect(css).toContain("@media (min-width: 48rem)");
    expect(css).toContain("novi-decorations--hero-corners");
    expect(css).toContain("novi-decorations--background-texture");
  });
});
