import { beforeEach, describe, expect, it, vi } from "vitest";
import { InvitationConfigV1DraftSchema } from "./invitationConfigV1";
import { defaultRosaSettings } from "./productionSettings";
import { rosaFixtureInput } from "../templates/rosa-ceremonial/v1/fixtures";
import { fingerprintInvitationConfigDraft } from "./lifecycle";

const { getAuthorizedClient, createServiceRoleClient, compileInvitationConfigV1 } = vi.hoisted(() => ({
  getAuthorizedClient: vi.fn(),
  createServiceRoleClient: vi.fn(),
  compileInvitationConfigV1: vi.fn(),
}));

vi.mock("@/lib/auth/authorization", () => ({ getAuthorizedClient }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient }));
vi.mock("../templates/shared-runtime/v1/compile", () => ({ compileInvitationConfigV1 }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/commercial/project-access", async () => {
  const { resolveCommercialAccess } = await import("@/lib/commercial/entitlements");
  return { loadProjectCommercialAccess: vi.fn(async () => ({ ...resolveCommercialAccess({ projectGrants: [], }), production: false, catalogDesignId: null })) };
});

const projectId = "11111111-1111-4111-8111-111111111111";
const eventId = "22222222-2222-4222-8222-222222222222";
const assetId = "33333333-3333-4333-8333-333333333333";

function candidate(capturedAt = "2026-09-25T04:00:00.000Z", name = "XV de Ana") {
  const sha = "a".repeat(64);
  return InvitationConfigV1DraftSchema.parse({
    schemaVersion: 1,
    release: { implementationKey: "shared-runtime", version: 1 },
    provenance: {
      source: "event-form-answers",
      sourceRevision: 1,
      capturedAt,
      sources: {
        facts: { fingerprint: sha },
        brief: { revision: 2, fingerprint: sha },
        entitlements: { fingerprint: sha },
        assets: { count: 1, fingerprint: sha },
      },
    },
    publicFacts: {
      event: {
        slug: "ana-xv",
        name,
        type: "xv",
        startsAt: "2027-02-20T19:00:00-05:00",
        timeZone: "America/Bogota",
        venue: { name: "Casa Loma", address: "Calle 1" },
      },
    },
    content: {
      hero: { title: name, protagonist: "Ana", venueLabel: "Casa Loma" },
      narrative: {},
      moments: [{ kind: "event", date: "2027-02-20", time: "19:00", venue: { name: "Casa Loma", address: "Calle 1" } }],
      details: {},
      footer: null,
    },
    design: {
      plan: { key: "garden-ceremony", revision: 1 },
      composition: {
        layoutKey: "garden-editorial",
        variants: { hero: "full-bleed", details: "timeline", rsvp: "cta" },
        heroFocalPoint: "right",
      },
      theme: { colorPalette: "sage-rose", typography: "serif-script" },
      decorations: [],
    },
    capabilities: { countdown: { payload: { target: "event-start" }, fallback: "omit" } },
    assets: [{ assetId, role: "hero", alt: "Retrato de Ana" }],
  });
}

function sourceClient(options: {
  storedDraft?: ReturnType<typeof candidate> | null;
  stale?: boolean;
  approved?: boolean;
  persistError?: Error;
  rosa?: boolean;
  transport?: boolean;
  noBrief?: boolean;
  catalogDesignId?: string;
  conflict?: boolean;
  astro?: boolean;
} = {}) {
  const draft = options.storedDraft === undefined ? candidate() : options.storedDraft;
  const fingerprint = draft ? fingerprintInvitationConfigDraft(draft) : null;
  const updatePayloads: Record<string, unknown>[] = [];
  const updateFilters: Array<[string, unknown]> = [];
  const event = {
    id: eventId,
    slug: "internal-event",
    name: "XV de Ana",
    type: "xv",
    form_answers: options.rosa ? { ...rosaFixtureInput().correctedAnswers, ...(options.transport ? { hasOrganizedTransport: "yes" } : {}) } : {},
    runtime_revision: 4,
    runtime_draft: draft,
    runtime_draft_fingerprint: fingerprint,
    runtime_draft_stale: options.stale ?? false,
    runtime_approved_fingerprint: options.approved ? fingerprint : null,
    runtime_approval_policy: options.approved ? "manual" : null,
  };
  const selectOne = (data: unknown) => ({
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data, error: null }) }),
    }),
  });
  const updateChain = (payload: Record<string, unknown>) => {
    updatePayloads.push(payload);
    const terminal = {
      maybeSingle: vi.fn().mockResolvedValue(
        payload.published_runtime && options.persistError
          ? { data: null, error: options.persistError }
          : { data: options.conflict ? null : { id: eventId }, error: null },
      ),
    };
    const chain: Record<string, unknown> = {};
    chain.eq = vi.fn((column, value) => { updateFilters.push([column, value]); return chain; });
    chain.select = vi.fn(() => terminal);
    return chain;
  };
  const events = {
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: event, error: null }) }),
    }),
    update: vi.fn(updateChain),
  };
  const assets = {
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          not: vi.fn().mockReturnValue({
            in: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({
                  data: [{
                    id: assetId,
                    project_id: projectId,
                    storage_path: "projects/ana.png",
                    mime_type: "image/png",
                    purpose: "invitation",
                    usage_consent_at: "2026-09-25T03:00:00.000Z",
                    asset_intent: "hero",
                    display_order: null,
                    approved_alt: "Retrato de Ana",
                  }],
                  error: null,
                }),
              }),
            }),
          }),
        }),
      }),
    }),
  };
  const client = {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "44444444-4444-4444-8444-444444444444" } }, error: null }) },
    from: vi.fn((table: string) => {
      if (table === "projects") return selectOne({ id: projectId, slug: "ana-xv", project_mode: "shared-runtime", catalog_design_id: options.catalogDesignId ?? (options.rosa ? "rosa-ceremonial" : null), production_settings: options.rosa ? defaultRosaSettings() : null, order_id: "order", packages: { capabilities: [] }, orders: options.astro ? { commercial_snapshot: { delivery: { destination: "astro" } } } : null });
      if (table === "orders") return selectOne({ commercial_snapshot: { design: { id: "rosa-ceremonial" } } });
      if (table === "events") return events;
      if (table === "project_briefs") return selectOne(options.noBrief ? null : { definition_id: "brief-v3", definition_version: 3, revision: 2, title: "Ana", summary: null, content: { world: "jardin_encantado", sensations: ["intima"] } });
      if (table === "project_assets") return assets;
      throw new Error(`Unexpected table ${table}`);
    }),
  };
  return { client, updatePayloads, updateFilters, fingerprint };
}

describe("InvitationConfigV1 actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createServiceRoleClient.mockReturnValue({ rpc: vi.fn().mockResolvedValue({ data: true, error: null }) });
    compileInvitationConfigV1.mockReturnValue({ ok: true, data: candidate("2026-09-25T04:05:00.000Z") });
  });

  it("rejects Novi generation, approval and publication for explicit Astro orders", async () => {
    const { client, updatePayloads } = sourceClient({ astro: true, rosa: true });
    getAuthorizedClient.mockResolvedValue(client);
    const actions = await import("./actions");
    for (const operation of [actions.generateInvitationConfigV1, actions.approveInvitationConfigV1, actions.publishApprovedInvitationConfigV1]) {
      expect(await operation(projectId)).toMatchObject({ success: false, code: "VALIDATION_ERROR", error: expect.stringContaining("Astro") });
    }
    expect(updatePayloads).toEqual([]);
    expect(compileInvitationConfigV1).not.toHaveBeenCalled();
  });



  it("guards generation and approval with the source revision read before compilation", async () => {
    const { client, updateFilters } = sourceClient();
    getAuthorizedClient.mockResolvedValue(client);
    const { generateInvitationConfigV1, approveInvitationConfigV1 } = await import("./actions");
    expect(await generateInvitationConfigV1(projectId)).toMatchObject({ success: true });
    expect(updateFilters).toContainEqual(["runtime_revision", 4]);
    updateFilters.length = 0;
    expect(await approveInvitationConfigV1(projectId)).toMatchObject({ success: true });
    expect(updateFilters).toContainEqual(["runtime_revision", 4]);
  });
  it("rejects a generation that lost its CAS instead of declaring a fresh draft", async () => {
    const { client } = sourceClient({ conflict: true });
    getAuthorizedClient.mockResolvedValue(client);
    const { generateInvitationConfigV1 } = await import("./actions");
    expect(await generateInvitationConfigV1(projectId)).toMatchObject({ success: false, code: "CONFLICT" });
  });

  it("generates Rosa from confirmed private settings without reading or inventing a brief", async () => {
    const { client, updatePayloads } = sourceClient({ rosa: true, noBrief: true });
    getAuthorizedClient.mockResolvedValue(client);
    const { generateInvitationConfigV1 } = await import("./actions");
    expect(await generateInvitationConfigV1(projectId)).toMatchObject({ success: true, data: { release: "rosa-ceremonial@1" } });
    expect(client.from).not.toHaveBeenCalledWith("project_briefs");
    expect(compileInvitationConfigV1).not.toHaveBeenCalled();
    expect(updatePayloads.at(-1)?.runtime_draft).toMatchObject({ assets: [], release: { implementationKey: "rosa-ceremonial", version: 1 }, provenance: { sources: { settings: { revision: 1 } } } });
  });
  it("blocks generation, approval and publication when Rosa cannot execute a contracted addon", async () => {
    const { client, updatePayloads } = sourceClient({ rosa: true, noBrief: true });
    getAuthorizedClient.mockResolvedValue(client);
    const { loadProjectCommercialAccess } = await import("@/lib/commercial/project-access");
    const { resolveCommercialAccess } = await import("@/lib/commercial/entitlements");
    const access = { ...resolveCommercialAccess({ projectGrants: [{ entitlement: "music", source: "addon" }] }), production: true, catalogDesignId: "rosa-ceremonial" };
    const actions = await import("./actions");
    for (const operation of [actions.generateInvitationConfigV1, actions.approveInvitationConfigV1, actions.publishApprovedInvitationConfigV1]) {
      vi.mocked(loadProjectCommercialAccess).mockResolvedValueOnce(access);
      expect(await operation(projectId)).toMatchObject({ success: false, code: "VALIDATION_ERROR", error: expect.stringContaining("music") });
    }
    expect(updatePayloads).toEqual([]);
  });
  it("blocks Rosa transport before normalization can discard its unsupported answers", async () => {
    const { client, updatePayloads } = sourceClient({ rosa: true, noBrief: true, transport: true });
    getAuthorizedClient.mockResolvedValue(client);
    const actions = await import("./actions");
    for (const operation of [actions.generateInvitationConfigV1, actions.approveInvitationConfigV1, actions.publishApprovedInvitationConfigV1]) {
      expect(await operation(projectId)).toMatchObject({ success: false, code: "VALIDATION_ERROR", error: expect.stringContaining("transporte") });
    }
    expect(updatePayloads).toEqual([]);
  });
  it("rejects unadapted commercial designs instead of selecting Shared", async () => {
    const { client, updatePayloads } = sourceClient({ catalogDesignId: "tierra-editorial" });
    getAuthorizedClient.mockResolvedValue(client);
    const { generateInvitationConfigV1 } = await import("./actions");
    expect(await generateInvitationConfigV1(projectId)).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(updatePayloads).toEqual([]);
    expect(compileInvitationConfigV1).not.toHaveBeenCalled();
  });

  it("blocks production when current commercial payment readiness is false", async () => {
    const { client, updatePayloads } = sourceClient({});
    getAuthorizedClient.mockResolvedValue(client);
    createServiceRoleClient.mockReturnValue({ rpc: vi.fn().mockResolvedValue({ data: false,error: null }) });
    const { generateInvitationConfigV1 } = await import("./actions");
    expect(await generateInvitationConfigV1(projectId)).toMatchObject({ success: false,code: "ACTIVATION_REQUIRED" });
    expect(compileInvitationConfigV1).not.toHaveBeenCalled();
    expect(updatePayloads).toEqual([]);
  });
  it("generates a private draft and clears prior approval without publishing", async () => {
    const { client, updatePayloads } = sourceClient({ approved: true });
    getAuthorizedClient.mockResolvedValue(client);
    const { generateInvitationConfigV1 } = await import("./actions");

    const result = await generateInvitationConfigV1(projectId);

    expect(result).toMatchObject({ success: true, data: { release: "shared-runtime@1" } });
    expect(updatePayloads.at(-1)).toMatchObject({
      runtime_draft: { publicFacts: { event: { name: "XV de Ana" } } },
      runtime_draft_stale: false,
      runtime_approved_fingerprint: null,
    });
    expect(updatePayloads.at(-1)).not.toHaveProperty("published_runtime");
  });

  it("refuses approval when the current canonical compilation differs", async () => {
    const { client, updatePayloads } = sourceClient();
    getAuthorizedClient.mockResolvedValue(client);
    compileInvitationConfigV1.mockReturnValue({ ok: true, data: candidate("2026-09-25T04:05:00.000Z", "XV de Elena") });
    const { approveInvitationConfigV1 } = await import("./actions");

    const result = await approveInvitationConfigV1(projectId);

    expect(result).toMatchObject({ success: false, code: "CONFLICT" });
    expect(updatePayloads.at(-1)).toMatchObject({ runtime_draft_stale: true, runtime_approved_fingerprint: null });
  });

  it.each([
    { reason: "database persistence fails", persistError: new Error("database unavailable"), conflict: false, message: "database unavailable" },
    { reason: "the source revision changes during media copying", persistError: undefined, conflict: true, message: "Las fuentes cambiaron durante la publicación." },
  ])("compensates copied media when $reason", async ({ persistError, conflict, message }) => {
    const { client, updatePayloads, updateFilters } = sourceClient({ approved: true, persistError, conflict });
    getAuthorizedClient.mockResolvedValue(client);
    const remove = vi.fn().mockResolvedValue({ error: null });
    createServiceRoleClient.mockReturnValue({ rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
      storage: {
        from: vi.fn().mockReturnValue({
          download: vi.fn().mockResolvedValue({ data: new Blob(["image"]), error: null }),
          upload: vi.fn().mockResolvedValue({ error: null }),
          remove,
        }),
      },
    });
    const { publishApprovedInvitationConfigV1 } = await import("./actions");

    const result = await publishApprovedInvitationConfigV1(projectId);

    expect(result).toMatchObject({ success: false, code: "CONFLICT", error: message });
    expect(updateFilters).toContainEqual(["runtime_revision", 4]);
    expect(remove).toHaveBeenCalledWith([expect.stringMatching(/^runtime\//)]);
    const persisted = updatePayloads.find((payload) => payload.published_runtime) as { published_runtime: Record<string, unknown> };
    expect(persisted.published_runtime).toMatchObject({
      publicFacts: { event: { name: "XV de Ana" } },
      assets: [expect.objectContaining({ path: expect.stringMatching(/^runtime\//) })],
    });
    expect(JSON.stringify(persisted.published_runtime)).not.toContain("projects/ana.png");
  });
});
