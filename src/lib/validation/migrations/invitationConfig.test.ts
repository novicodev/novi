import { describe, expect, it } from "vitest";
import { CURRENT_CONFIG_VERSION } from "../invitation";
import { migrateConfig, MIGRATIONS } from "./invitationConfig";

/**
 * Config-migration contract (spec: config-migration).
 * migrateConfig is PURE, TOTAL (never throws) and FORWARD-ONLY:
 * - v0 (blob lacking a numeric version, or explicit 0) → chain applied forward.
 * - v === CURRENT_CONFIG_VERSION → pass-through, migrated: false.
 * - v > CURRENT_CONFIG_VERSION → pass-through, migrated: false (boundary Zod
 *   decides — permissive render paths, strict editor save boundary).
 */

/** A complete, valid-at-v0 config blob (identity fields valid for Zod later). */
function v0Blob() {
  return {
    event: { name: "Evento migrado", slug: "evento-migrado", type: "event" },
    hero: { title: "Título" },
    countdown: { enabled: true },
    gallery: ["https://example.com/a.jpg"],
    location: { name: null },
    rsvp: { enabled: true },
    theme: { primaryColor: "#111827" },
  };
}

describe("migrateConfig — v0 blobs migrate forward", () => {
  it("a blob without config_version gains config_version 1 and migrated: true", () => {
    const blob = v0Blob();
    const result = migrateConfig(blob);

    expect(result.migrated).toBe(true);
    expect(result.config).toEqual({ ...blob, config_version: 1 });
  });

  it("an explicit config_version 0 migrates like v0", () => {
    const result = migrateConfig({ ...v0Blob(), config_version: 0 });

    expect(result.migrated).toBe(true);
    expect((result.config as { config_version?: number }).config_version).toBe(1);
  });

  it("a non-number version (string/null) is treated as v0 and migrates", () => {
    for (const bogus of ["1", null]) {
      const result = migrateConfig({ ...v0Blob(), config_version: bogus });
      expect(result.migrated).toBe(true);
      expect((result.config as { config_version?: number }).config_version).toBe(1);
    }
  });

  it("migration preserves every unknown/stray key (permissive boundary semantics)", () => {
    const blob = { ...v0Blob(), someFutureKey: { nested: true } };
    const result = migrateConfig(blob);

    expect(result.migrated).toBe(true);
    expect((result.config as Record<string, unknown>).someFutureKey).toEqual({ nested: true });
  });

  it("migration does not mutate the input blob (pure function)", () => {
    const blob = v0Blob();
    const snapshot = structuredClone(blob);

    migrateConfig(blob);

    expect(blob).toEqual(snapshot);
  });
});

describe("migrateConfig — pass-through (no migration needed)", () => {
  it("a v1 blob passes through untouched with migrated: false", () => {
    const blob = { ...v0Blob(), config_version: CURRENT_CONFIG_VERSION };
    const result = migrateConfig(blob);

    expect(result.migrated).toBe(false);
    expect(result.config).toEqual(blob);
  });

  it("a blob from a FUTURE version (v > current) passes through and never throws", () => {
    const future = { ...v0Blob(), config_version: CURRENT_CONFIG_VERSION + 1, newField: "x" };
    const farFuture = { ...v0Blob(), config_version: CURRENT_CONFIG_VERSION + 99 };

    for (const blob of [future, farFuture]) {
      const result = migrateConfig(blob);
      expect(result.migrated).toBe(false);
      expect(result.config).toEqual(blob);
    }
  });

  it("non-object blobs pass through untouched and never throw (total function)", () => {
    for (const degenerate of [null, undefined, 42, "blob", [], true]) {
      const result = migrateConfig(degenerate as unknown);
      expect(result.migrated).toBe(false);
      expect(result.config).toBe(degenerate);
    }
  });
});

describe("migration chain completeness (forward-only invariant)", () => {
  it("the highest migration step equals CURRENT_CONFIG_VERSION", () => {
    const steps = Object.keys(MIGRATIONS).map(Number);
    expect(Math.max(...steps)).toBe(CURRENT_CONFIG_VERSION);
  });

  it("every intermediate version 1..CURRENT has a step (all paths reachable)", () => {
    for (let v = 1; v <= CURRENT_CONFIG_VERSION; v++) {
      expect(MIGRATIONS[v], `missing migration step for target version ${v}`).toBeDefined();
    }
  });

  it("applying the whole chain to a v0 blob lands exactly at CURRENT_CONFIG_VERSION", () => {
    const blob = v0Blob();
    const result = migrateConfig(blob);

    expect((result.config as { config_version?: number }).config_version).toBe(
      CURRENT_CONFIG_VERSION
    );
  });
});
