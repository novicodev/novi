import { describe, it, expect } from "vitest";
import {
  parsePublishedInvitationConfig,
  resolvePublicInvitationPipeline,
} from "@/lib/public-invitation";
import { defaultConfig as basicDefault } from "@/invitations/legacy/templates/basic-event-v1/config";

/**
 * WU-6 public routing (sprint1-sales-machine): the published_invitations
 * view read boundary. parsePublishedInvitationConfig migrates the gated
 * published_config blob forward and permissive-parses it — the single function
 * that decides whether a public slug renders or 404s. These tests pin the
 * boundary: valid blobs resolve, hard-invalid blobs resolve to null (404),
 * v0 (pre-versioning) blobs migrate, unknown keys are stripped not rejected.
 *
 * Fixtures derive from the real basic-event defaultConfig (the exact shape
 * the form's InvitationConfig builder persists), so the boundary is tested
 * against production-shaped blobs — all root sections present.
 */

type Json = Record<string, unknown>;

function baseConfig(): Json {
  return structuredClone(basicDefault) as unknown as Json;
}

/** Production-shaped valid config (all root sections + event/hero overrides). */
function validConfig(overrides: Json = {}): Json {
  const base = baseConfig();
  return {
    ...base,
    event: { ...(base.event as Json), name: "Boda Salomé", slug: "salome-port-boda" },
    hero: { ...(base.hero as Json), title: "Salomé & Port" },
    ...overrides,
  };
}

/** A pre-versioning blob: same shape, no config_version marker. */
function v0Config(): Json {
  const v0 = validConfig();
  delete v0.config_version;
  return v0;
}

describe("parsePublishedInvitationConfig (public read boundary)", () => {
  it("resolves a valid current-version blob to its parsed config", () => {
    const parsed = parsePublishedInvitationConfig(validConfig({ config_version: 1 }));

    expect(parsed).not.toBeNull();
    expect(parsed!.hero.title).toBe("Salomé & Port");
    expect(parsed!.event.name).toBe("Boda Salomé");
  });

  it("migrates a v0 (pre-versioning) blob forward and still resolves it", () => {
    // No config_version marker — the migrator must stamp v1, not reject.
    const parsed = parsePublishedInvitationConfig(v0Config());

    expect(parsed).not.toBeNull();
    expect(parsed!.config_version).toBe(1);
    expect(parsed!.hero.title).toBe("Salomé & Port");
  });

  it("returns null for a hard-invalid blob (missing required event section)", () => {
    const parsed = parsePublishedInvitationConfig({ hero: { title: "Solo título" } });

    expect(parsed).toBeNull();
  });

  it("returns null for a blob with invalid field types", () => {
    const parsed = parsePublishedInvitationConfig(
      validConfig({ hero: { title: 123 }, event: { name: "X", slug: "ab" } }),
    );

    expect(parsed).toBeNull();
  });

  it("returns null for a non-object blob", () => {
    expect(parsePublishedInvitationConfig("nope")).toBeNull();
    expect(parsePublishedInvitationConfig(42)).toBeNull();
    expect(parsePublishedInvitationConfig(null)).toBeNull();
  });

  it("strips unknown keys permissively instead of rejecting the blob", () => {
    const parsed = parsePublishedInvitationConfig(
      validConfig({ someFutureKey: { nested: true } }),
    );

    expect(parsed).not.toBeNull();
    expect(parsed!.hero.title).toBe("Salomé & Port");
  });
});

describe("resolvePublicInvitationPipeline", () => {
  it("dispatches from project mode rather than snapshot presence", () => {
    expect(resolvePublicInvitationPipeline({ project_mode: "shared-runtime" })).toBe("shared-runtime");
    expect(resolvePublicInvitationPipeline({ project_mode: "legacy-template" })).toBe("legacy-template");
  });

  it("fails closed for an unknown or absent mode", () => {
    expect(resolvePublicInvitationPipeline({ project_mode: "bespoke-v2" })).toBeNull();
    expect(resolvePublicInvitationPipeline({ project_mode: null })).toBeNull();
  });
});
