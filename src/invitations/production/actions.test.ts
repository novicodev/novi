import { beforeEach, describe, expect, it, vi } from "vitest";
import { isSigned, withSignature } from "@/invitations/kit/signature/signature";
import { defaultRosaSettings, defaultXvRomanticoSettings } from "@/invitations/runtime/productionSettings";
import { rosaFixtureInput } from "@/invitations/templates/rosa-ceremonial/v1/fixtures";
import type { AuthoredRuntimeDraft } from "@/invitations/runtime/authoredConfig";
import { samplePhoto } from "@/../tests/helpers/photo";

const { getAuthorizedClient, createServiceRoleClient } = vi.hoisted(() => ({
  getAuthorizedClient: vi.fn(),
  createServiceRoleClient: vi.fn(),
}));

vi.mock("@/lib/auth/authorization", () => ({ getAuthorizedClient }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/commercial/project-access", async () => {
  const { resolveCommercialAccess } = await import("@/lib/commercial/entitlements");
  return { loadProjectCommercialAccess: vi.fn(async () => ({ ...resolveCommercialAccess({ projectGrants: [] }), production: true, catalogDesignId: "rosa-ceremonial" })) };
});

const projectId = "11111111-1111-4111-8111-111111111111";
const eventId = "22222222-2222-4222-8222-222222222222";
const assetId = "33333333-3333-4333-8333-333333333333";

type Options = {
  storedDraft?: AuthoredRuntimeDraft | null;
  stale?: boolean;
  revision?: number;
  conflict?: boolean;
  persistError?: Error;
  orderDesign?: string;
  xv?: boolean;
  projectAlreadyMoved?: boolean;
};

function harness(options: Options = {}) {
  const updates: Array<{ payload: Record<string, unknown>; filters: Array<[string, unknown]> }> = [];
  const settings = options.xv ? defaultXvRomanticoSettings() : { ...defaultRosaSettings(), heroAssetId: assetId };
  const design = options.xv ? "xv-romantico" : "rosa-ceremonial";
  const event = {
    id: eventId,
    slug: "internal-event",
    name: "XV de Lucía",
    type: "xv",
    form_answers: rosaFixtureInput().correctedAnswers,
    runtime_revision: options.revision ?? 4,
    runtime_draft: options.storedDraft ?? null,
    runtime_draft_fingerprint: null,
    runtime_draft_stale: options.stale ?? false,
    runtime_approved_fingerprint: null,
    runtime_approval_policy: null,
  };
  const selectOne = (data: unknown) => ({
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data, error: null }) }),
    }),
  });
  const updateChain = (payload: Record<string, unknown>) => {
    const record = { payload, filters: [] as Array<[string, unknown]> };
    updates.push(record);
    const chain: Record<string, unknown> = {};
    chain.eq = vi.fn((column: string, value: unknown) => { record.filters.push([column, value]); return chain; });
    chain.select = vi.fn(() => ({
      maybeSingle: vi.fn().mockResolvedValue(
        payload.published_runtime && options.persistError
          ? { data: null, error: options.persistError }
          : { data: options.conflict ? null : { id: eventId, runtime_revision: (options.revision ?? 4) + 1 }, error: null },
      ),
    }));
    return chain;
  };
  const asset = {
    id: assetId,
    project_id: projectId,
    storage_path: `${projectId}/assets/${assetId}.png`,
    mime_type: "image/png",
    purpose: "invitation",
    usage_consent_at: "2026-09-25T03:00:00.000Z",
    asset_intent: "hero",
    display_order: null,
    approved_alt: "Retrato de Lucía",
  };
  const order = (result: unknown) => ({ order: vi.fn().mockReturnValue(result) });
  const assets = {
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          not: vi.fn().mockReturnValue({
            in: vi.fn().mockReturnValue(order(order(Promise.resolve({ data: [asset], error: null })))),
          }),
        }),
      }),
    }),
  };
  const rpc = vi.fn().mockResolvedValue(
    options.projectAlreadyMoved
      ? { data: null, error: { message: "Project status changed concurrently; reload and retry", code: "P0001" } }
      : { data: { project_id: projectId, status: "in_progress" }, error: null },
  );
  const client = {
    rpc,
    from: vi.fn((table: string) => {
      if (table === "projects") return selectOne({ id: projectId, slug: "lucia-xv", project_mode: "shared-runtime", catalog_design_id: design, production_settings: settings, order_id: "order", orders: null });
      if (table === "orders") return selectOne({ commercial_snapshot: { design: { id: options.orderDesign ?? design } } });
      if (table === "events") return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: event, error: null }) }),
        }),
        update: vi.fn(updateChain),
      };
      if (table === "project_assets") return assets;
      throw new Error(`Unexpected table ${table}`);
    }),
  };
  return { client, updates, rpc };
}

function serviceWithStorage(ready = true) {
  const storage = {
    download: vi.fn().mockResolvedValue({ data: samplePhoto(), error: null }),
    upload: vi.fn().mockResolvedValue({ error: null }),
    remove: vi.fn().mockResolvedValue({ error: null }),
  };
  createServiceRoleClient.mockReturnValue({
    rpc: vi.fn().mockResolvedValue({ data: ready, error: null }),
    storage: { from: vi.fn().mockReturnValue(storage) },
  });
  return storage;
}

async function savedDraft(): Promise<AuthoredRuntimeDraft> {
  const { client, updates } = harness();
  getAuthorizedClient.mockResolvedValue(client);
  const { saveInvitationDraft } = await import("./actions");
  expect(await saveInvitationDraft(projectId)).toMatchObject({ success: true });
  return updates[0].payload.runtime_draft as AuthoredRuntimeDraft;
}

describe("simplified production actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    serviceWithStorage();
  });

  it("rejects invalid input and unauthenticated callers without reading sources", async () => {
    const { saveInvitationDraft, publishInvitationDraft } = await import("./actions");
    expect(await saveInvitationDraft("not-a-uuid")).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(await publishInvitationDraft(projectId, -1)).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    getAuthorizedClient.mockResolvedValue(null);
    expect(await saveInvitationDraft(projectId)).toMatchObject({ success: false, code: "UNAUTHORIZED" });
    expect(await publishInvitationDraft(projectId, 4)).toMatchObject({ success: false, code: "UNAUTHORIZED" });
  });

  it("saves a fresh Rosa draft under the revision it read and returns the new revision", async () => {
    const { client, updates } = harness();
    getAuthorizedClient.mockResolvedValue(client);
    const { saveInvitationDraft } = await import("./actions");

    const result = await saveInvitationDraft(projectId);

    expect(result).toMatchObject({ success: true, data: { revision: 5, release: "rosa-ceremonial@1" } });
    expect(updates).toHaveLength(1);
    expect(updates[0].payload).toMatchObject({
      runtime_draft: { release: { implementationKey: "rosa-ceremonial", version: 1 }, assets: [{ assetId, role: "hero" }] },
      runtime_draft_stale: false,
      runtime_draft_fingerprint: expect.stringMatching(/^[a-f0-9]{64}$/),
      runtime_approved_fingerprint: null,
    });
    expect(updates[0].payload).not.toHaveProperty("published_runtime");
    expect(updates[0].payload).not.toHaveProperty("status");
    expect(updates[0].filters).toContainEqual(["runtime_revision", 4]);
  });

  it("signs the first draft, keeps what the next ones had and obeys the operator", async () => {
    const { saveInvitationDraft } = await import("./actions");
    const save = async (storedDraft: AuthoredRuntimeDraft | null, signature?: boolean) => {
      const { client, updates } = harness({ storedDraft });
      getAuthorizedClient.mockResolvedValue(client);
      expect(await saveInvitationDraft(projectId, signature)).toMatchObject({ success: true });
      return updates[0].payload.runtime_draft as AuthoredRuntimeDraft;
    };
    const first = await save(null), removed = await save(first, false);
    expect([first, await save(first), removed, await save(removed), await save(removed, true)].map(isSigned)).toEqual([true, true, false, false, true]);
    expect(await saveInvitationDraft(projectId, "sí" as never)).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
  });

  it("publishes a draft from before the signature as it is", async () => {
    const draft = withSignature(await savedDraft(), false);
    const { client, updates } = harness({ storedDraft: draft });
    getAuthorizedClient.mockResolvedValue(client);
    const { publishInvitationDraft } = await import("./actions");
    expect(await publishInvitationDraft(projectId, 4)).toMatchObject({ success: true });
    expect(isSigned(updates[0].payload.published_runtime)).toBe(false);
  });

  it("moves a ready project to in_progress through the audited RPC after the draft is saved (#374)", async () => {
    const { client, rpc } = harness();
    getAuthorizedClient.mockResolvedValue(client);
    const { saveInvitationDraft } = await import("./actions");

    expect(await saveInvitationDraft(projectId)).toMatchObject({ success: true });
    expect(rpc).toHaveBeenCalledWith("transition_project_status", {
      p_project_id: projectId,
      p_target_status: "in_progress",
      p_expected_status: "ready",
    });
  });

  it("keeps the saved draft when the project already left ready", async () => {
    const { client, rpc } = harness({ projectAlreadyMoved: true });
    getAuthorizedClient.mockResolvedValue(client);
    const { saveInvitationDraft } = await import("./actions");

    expect(await saveInvitationDraft(projectId)).toMatchObject({ success: true, data: { revision: 5 } });
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("does not touch the project status when the draft save conflicts", async () => {
    const { client, rpc } = harness({ conflict: true });
    getAuthorizedClient.mockResolvedValue(client);
    const { saveInvitationDraft } = await import("./actions");

    expect(await saveInvitationDraft(projectId)).toMatchObject({ success: false, code: "CONFLICT" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("reports a conflict when the revision moved between reading and saving", async () => {
    const { client } = harness({ conflict: true });
    getAuthorizedClient.mockResolvedValue(client);
    const { saveInvitationDraft } = await import("./actions");
    expect(await saveInvitationDraft(projectId)).toMatchObject({ success: false, code: "CONFLICT" });
  });

  it("keeps templates outside the pilot on the existing approval flow", async () => {
    const { client, updates } = harness({ xv: true });
    getAuthorizedClient.mockResolvedValue(client);
    const { saveInvitationDraft, publishInvitationDraft } = await import("./actions");
    expect(await saveInvitationDraft(projectId)).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(await publishInvitationDraft(projectId, 4)).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(updates).toEqual([]);
  });

  it.each([
    { name: "payment is not confirmed", ready: false, orderDesign: undefined, code: "ACTIVATION_REQUIRED" },
    { name: "the template differs from the ordered design", ready: true, orderDesign: "xv-romantico", code: "VALIDATION_ERROR" },
  ])("refuses to save or publish when $name", async ({ ready, orderDesign, code }) => {
    const draft = await savedDraft();
    const { client, updates } = harness({ storedDraft: draft, orderDesign });
    getAuthorizedClient.mockResolvedValue(client);
    const storage = serviceWithStorage(ready);
    const { saveInvitationDraft, publishInvitationDraft } = await import("./actions");
    expect(await saveInvitationDraft(projectId)).toMatchObject({ success: false, code });
    expect(await publishInvitationDraft(projectId, 4)).toMatchObject({ success: false, code });
    expect(updates).toEqual([]);
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it.each([
    { name: "a revision other than the one previewed", options: { revision: 6 } },
    { name: "a stale draft", options: { stale: true } },
  ])("rejects publishing $name without touching published_runtime", async ({ options }) => {
    const draft = await savedDraft();
    const { client, updates } = harness({ storedDraft: draft, ...options });
    getAuthorizedClient.mockResolvedValue(client);
    const storage = serviceWithStorage();
    const { publishInvitationDraft } = await import("./actions");
    expect(await publishInvitationDraft(projectId, 4)).toMatchObject({ success: false, code: "CONFLICT" });
    expect(updates).toEqual([]);
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it("requires a saved draft before publishing", async () => {
    const { client, updates } = harness({ storedDraft: null });
    getAuthorizedClient.mockResolvedValue(client);
    const { publishInvitationDraft } = await import("./actions");
    expect(await publishInvitationDraft(projectId, 4)).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(updates).toEqual([]);
  });

  it("publishes exactly the previewed revision with opaque media", async () => {
    const draft = await savedDraft();
    const { client, updates } = harness({ storedDraft: draft });
    getAuthorizedClient.mockResolvedValue(client);
    const storage = serviceWithStorage();
    const { publishInvitationDraft } = await import("./actions");

    const result = await publishInvitationDraft(projectId, 4);

    expect(result).toMatchObject({ success: true, data: { revision: 5, release: "rosa-ceremonial@1", publicPath: "/lucia-xv" } });
    expect(storage.upload).toHaveBeenCalledTimes(1);
    expect(storage.remove).not.toHaveBeenCalled();
    expect(updates).toHaveLength(1);
    expect(updates[0].payload).toMatchObject({
      status: "published",
      published_at: expect.any(String),
      runtime_published_fingerprint: expect.stringMatching(/^[a-f0-9]{64}$/),
      published_runtime: { release: { implementationKey: "rosa-ceremonial" }, assets: [expect.objectContaining({ path: expect.stringMatching(/^runtime\//) })] },
    });
    expect(JSON.stringify(updates[0].payload.published_runtime)).not.toContain(`${projectId}/assets/`);
    expect(updates[0].filters).toEqual(expect.arrayContaining([["runtime_revision", 4], ["runtime_draft_stale", false]]));
  });

  it("does not publish a main photo that cannot be read", async () => {
    const { client, updates } = harness({ storedDraft: await savedDraft() });
    getAuthorizedClient.mockResolvedValue(client);
    const storage = serviceWithStorage();
    storage.download.mockResolvedValue({ data: new Blob(["damaged"]), error: null });
    const { publishInvitationDraft } = await import("./actions");

    expect(await publishInvitationDraft(projectId, 4)).toMatchObject({ success: false, code: "STORAGE_ERROR" });
    expect(storage.upload).not.toHaveBeenCalled();
    expect(updates).toHaveLength(0);
  });

  it.each([
    { name: "the database write fails", options: { persistError: new Error("database unavailable") }, code: "DB_ERROR" },
    { name: "the revision moves during media copying", options: { conflict: true }, code: "CONFLICT" },
  ])("removes copied media when $name", async ({ options, code }) => {
    const draft = await savedDraft();
    const { client } = harness({ storedDraft: draft, ...options });
    getAuthorizedClient.mockResolvedValue(client);
    const storage = serviceWithStorage();
    const { publishInvitationDraft } = await import("./actions");

    expect(await publishInvitationDraft(projectId, 4)).toMatchObject({ success: false, code });
    expect(storage.upload).toHaveBeenCalledTimes(1);
    expect(storage.remove).toHaveBeenCalledWith([expect.stringMatching(/^runtime\//)]);
  });
});
