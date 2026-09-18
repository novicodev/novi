import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  isSharedRuntimeThemeContrastSafe,
  resolveSharedRuntimeTheme,
  SHARED_RUNTIME_PALETTE_PRESETS,
} from "./theme";

describe("Shared Runtime theme catalog", () => {
  it("resolves concrete defaults for every approved layout", () => {
    const portrait = resolveSharedRuntimeTheme({ layoutKey: "portrait-ceremony" });
    const garden = resolveSharedRuntimeTheme({ layoutKey: "garden-editorial" });
    expect(portrait.tokens["--inv-bg"]).toBe(SHARED_RUNTIME_PALETTE_PRESETS["ivory-gold"].background);
    expect(garden.tokens["--inv-font-script"]).toContain("ui-serif");
  });

  it("keeps every shipped palette above the contrast thresholds", () => {
    for (const palette of Object.values(SHARED_RUNTIME_PALETTE_PRESETS)) {
      expect(isSharedRuntimeThemeContrastSafe(palette)).toBe(true);
    }
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
  });

  it("allows only semantic color overrides and rejects inaccessible results", () => {
    const resolved = resolveSharedRuntimeTheme({
      layoutKey: "garden-editorial",
      overrides: { accent: "#005a9c" },
    });
    expect(resolved.tokens["--inv-accent"]).toBe("#005a9c");
    expect(() => resolveSharedRuntimeTheme({ layoutKey: "garden-editorial", overrides: { text: "#ffffff" } })).toThrow(/accessible contrast/);
  });
});
