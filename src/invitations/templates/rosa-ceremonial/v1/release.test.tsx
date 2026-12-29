import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { compileRuntimeConfig } from "@/invitations/runtime/compileRuntimeConfig";
import { AuthoredRuntimeDraftSchema, AuthoredRuntimePublishedSchema } from "@/invitations/runtime/authoredConfig";
import { LegacyPublishedInvitationDataSchema, PublishedInvitationDataSchema } from "@/invitations/runtime/schema";
import { isInvitationConfigV1, isSharedRuntimeDocument } from "@/invitations/runtime/types";
import { fingerprintInvitationConfigDraft, isSameInvitationConfigCandidate } from "@/invitations/runtime/lifecycle";
import { publishInvitationConfigV1Snapshot } from "@/invitations/runtime/publishOperation";
import { renderRuntimeConfig } from "@/invitations/runtime/renderRuntimeConfig";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { RosaDraftSchema } from "./schema";
import { rosaFixtureInput } from "./fixtures";
import { samplePhoto } from "@/../tests/helpers/photo";
vi.mock("server-only", () => ({}));

export function candidate(reduced = false) {
  const sources = rosaFixtureInput(reduced);
  const result = compileRuntimeConfig({ release: sources.settings.release, sources });
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return RosaDraftSchema.parse(result.data);
}

describe("Rosa release boundaries and retained snapshots", () => {
  it.each([false, true])("retains compiled snapshot reduced=%s", async (reduced) => {
    await expect(JSON.stringify(candidate(reduced), null, 2) + "\n").toMatchFileSnapshot(`../../../../../tests/fixtures/runtime/rosa-${reduced ? "b" : "a"}.json`);
  });
  it.each([false, true])("uses identical JSX for signed preview and public projection reduced=%s", async (reduced) => {
    const draft = candidate(reduced);
    const publicDocument = { ...draft, assets: [] };
    expect(PublishedInvitationDataSchema.safeParse(publicDocument).success).toBe(true);
    expect(isInvitationConfigV1(draft)).toBe(false);
    expect(isSharedRuntimeDocument(draft)).toBe(false);
    const data = renderRuntimeConfig({ config: draft, assets: [] });
    const markup = renderToStaticMarkup(await InvitationRuntime({ data }));
    expect(markup).toContain('data-release="rosa-ceremonial@1"');
    expect(markup).not.toContain("SectionFrame");
    expect(markup).not.toContain("Elegir este diseño");
    if (reduced) {
      expect(markup).not.toContain("wa.me");
      expect(markup).not.toContain("Cómo llegar");
    }
    if (reduced) {
      expect(markup).not.toContain('data-beat="welcome"');
      expect(markup).not.toContain('data-beat="details"');
      expect(markup).not.toContain("Ceremonia");
    }
    expect(renderToStaticMarkup(await InvitationRuntime({ data: renderRuntimeConfig({ config: publicDocument, assets: [] }) }))).toBe(markup);
  });
  it("fails closed for unknown releases, design options and asset reference phases", () => {
    const draft = candidate();
    for (const release of [{ implementationKey: "rosa-ceremonial", version: 2 }, { implementationKey: "unknown", version: 1 }]) {
      expect(AuthoredRuntimeDraftSchema.safeParse({ ...draft, release }).success).toBe(false);
      expect(AuthoredRuntimePublishedSchema.safeParse({ ...draft, release }).success).toBe(false);
      expect(PublishedInvitationDataSchema.safeParse({ ...draft, release }).success).toBe(false);
    }
    expect(AuthoredRuntimePublishedSchema.safeParse({ ...draft, assets: [{ assetId: crypto.randomUUID(), role: "hero", alt: "test" }] }).success).toBe(false);
    expect(AuthoredRuntimeDraftSchema.safeParse({ ...draft, assets: [{ path: "runtime/secret.jpg", role: "hero", alt: "test" }] }).success).toBe(false);
  });
  it("never accepts a legacy-shaped payload under Rosa's release identity", () => {
    const legacy = {
      release: { implementationKey: "rosa-ceremonial", version: 1 },
      event: { slug: "rosa-legacy", name: "Synthetic", type: "xv", startsAt: "2027-10-16T19:00:00-05:00", timeZone: "America/Bogota", venue: { name: "Test", address: "Test" } },
      content: { hero: { title: "Synthetic", protagonist: "Synthetic" }, invitation: { paragraphs: [] }, details: [] },
      capabilities: [], assets: [], rsvp: null, music: null,
    };
    expect(LegacyPublishedInvitationDataSchema.safeParse(legacy).success).toBe(false);
    expect(PublishedInvitationDataSchema.safeParse(legacy).success).toBe(false);
  });
  it("invalidates freshness on every settings change, preserving operational capture-time exclusion", () => {
    const draft = candidate();
    expect(isSameInvitationConfigCandidate(draft, { ...draft, provenance: { ...draft.provenance, capturedAt: "2026-10-15T12:00:00Z" } })).toBe(true);
    const sources = rosaFixtureInput();
    const result = compileRuntimeConfig({ release: sources.settings.release, sources: { ...sources, settings: { ...sources.settings, palette: "marfil-ciruela", revision: 2 } } });
    if (!result.ok) throw new Error("fixture");
    expect(isSameInvitationConfigCandidate(draft, result.data)).toBe(false);
    expect(fingerprintInvitationConfigDraft(draft)).not.toBe(fingerprintInvitationConfigDraft(result.data));
    expect(isSameInvitationConfigCandidate(draft, candidate(true))).toBe(false);
  });
  it.each([false, true])("compensates copied Rosa media on returned or thrown persistence failure: thrown=%s", async (thrown) => {
    const draft = { ...candidate(), assets: [{ assetId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", role: "hero" as const, alt: "Arte autorizado" }] };
    const remove = vi.fn(async () => {});
    await expect(publishInvitationConfigV1Snapshot({
      draft,
      sources: [{ id: draft.assets[0].assetId, storage_path: "private/scoped.png", mime_type: "image/png" }],
      storage: { download: async () => ({ data: samplePhoto(), error: null }), upload: async () => ({ error: null }), remove },
      persist: async (approved, published) => {
        expect(approved).toEqual(draft);
        expect(published.release).toEqual(draft.release);
        expect(JSON.stringify(published)).not.toContain("private/scoped.png");
        if (thrown) throw new Error("conflict");
        return { error: new Error("conflict") };
      },
    })).rejects.toThrow("conflict");
    expect(remove).toHaveBeenCalledWith("runtime-assets", [expect.stringMatching(/^runtime\//)]);
  });
  it("retains the shipped v1 artwork and font bytes", () => {
    const assets = JSON.parse(readFileSync("tests/fixtures/runtime/rosa-v1-assets.json", "utf8")) as Record<string, { sha256: string; bytes: number }>;
    for (const [path, expected] of Object.entries(assets)) {
      const bytes = readFileSync(`public/invitation-releases/rosa-ceremonial/v1/${path}`);
      expect(bytes.length).toBe(expected.bytes);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(expected.sha256);
    }
  });
  it("keeps server-only compiler code out of serializable release metadata", () => {
    expect(readFileSync("src/invitations/templates/rosa-ceremonial/v1/manifest.ts", "utf8")).not.toContain('from "./compile"');
  });
});
