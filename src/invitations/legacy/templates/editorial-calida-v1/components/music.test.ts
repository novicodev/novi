import { describe, expect, it } from "vitest";
import { musicUrlPresent } from "./music";

/**
 * MusicPlayer presence gate (spec: shared-primitives — "MusicPlayer renders
 * only when musicUrl set"). Pure function so the component can be a thin
 * behavior shell: zero DOM nodes when the URL is absent.
 */

describe("musicUrlPresent", () => {
  it("is false when musicUrl is null or undefined (invitation without music)", () => {
    expect(musicUrlPresent(null)).toBe(false);
    expect(musicUrlPresent(undefined)).toBe(false);
  });

  it("is false for empty or whitespace-only strings", () => {
    expect(musicUrlPresent("")).toBe(false);
    expect(musicUrlPresent("   ")).toBe(false);
  });

  it("is true for a real track URL", () => {
    expect(musicUrlPresent("https://cdn.example.com/track.mp3")).toBe(true);
  });

  it("trims surrounding whitespace before deciding", () => {
    expect(musicUrlPresent("  https://cdn.example.com/track.mp3  ")).toBe(true);
  });
});