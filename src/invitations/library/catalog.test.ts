import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getInvitationCatalogEntry, invitationCatalog } from "./catalog";
import { CATALOG_STATUSES } from "./types";

describe("invitation component catalog", () => {
  it("uses unique ids and points every entry to reviewable repository evidence", () => {
    const ids = invitationCatalog.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const entry of invitationCatalog) {
      expect(entry.sourcePaths.length).toBeGreaterThan(0);
      for (const sourcePath of entry.sourcePaths) {
        expect(sourcePath.startsWith("/")).toBe(false);
        expect(existsSync(resolve(process.cwd(), sourcePath))).toBe(true);
      }
    }
  });

  it("keeps every initial composition as study-only reference material", () => {
    const compositions = invitationCatalog.filter((entry) => entry.level === "composition");
    expect(compositions.length).toBeGreaterThan(0);
    expect(compositions.every((entry) => entry.status === "reference")).toBe(true);
    expect(compositions.every((entry) => entry.availability === "study-only")).toBe(true);
  });

  it("does not expose study-only material as importable inventory", () => {
    const invalid = invitationCatalog.filter(
      (entry) => entry.availability === "study-only" && entry.status !== "reference"
    );
    expect(invalid).toEqual([]);
  });

  it("supports the lifecycle vocabulary without requiring unused candidates", () => {
    expect(CATALOG_STATUSES).toEqual(["stable", "candidate", "reference", "deprecated"]);
    expect(invitationCatalog.some((entry) => entry.status === "stable")).toBe(true);
    expect(invitationCatalog.some((entry) => entry.status === "reference")).toBe(true);
  });

  it("looks up only known typed entries", () => {
    expect(getInvitationCatalogEntry("pattern.countdown-engine")?.status).toBe("stable");
  });
});


describe("importable kit inventory", () => {
  it("does not advertise legacy-only presentations as reusable Kit components", () => {
    for (const entry of invitationCatalog.filter((item) => item.availability === "importable")) {
      expect(entry.sourcePaths.every((path) => path.startsWith("src/invitations/kit/"))).toBe(true);
    }
  });
});
