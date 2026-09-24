import { beforeEach, describe, expect, it, vi } from "vitest";

const { getAuthorizedClient, createServiceRoleClient } = vi.hoisted(() => ({
  getAuthorizedClient: vi.fn(),
  createServiceRoleClient: vi.fn(),
}));

const { fingerprintRuntimeSource } = vi.hoisted(() => ({
  fingerprintRuntimeSource: vi.fn(() => "a".repeat(64)),
}));

vi.mock("@/lib/auth/authorization", () => ({ getAuthorizedClient }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient }));
vi.mock("./sourceFingerprint", () => ({ fingerprintRuntimeSource }));
vi.mock("server-only", () => ({}));

function sourceClient(options: { brief?: boolean; persistError?: Error } = {}) {
  const updatePayloads: unknown[] = [];
  const project = {
    id: "11111111-1111-4111-8111-111111111111",
    slug: "ana-xv",
    packages: { capabilities: ["guestManagement"] },
  };
  const event = {
    id: "22222222-2222-4222-8222-222222222222",
    slug: "internal-event",
    name: "XV de Ana",
    type: "xv",
    template: "basic-event-v1",
    form_answers: {},
    projects: { templates: { definition_ref: "basic-event-v1" } },
  };
  const selectRow = (data: unknown) => ({
    select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data, error: null }) }) }),
  });
  const events = {
    select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: event, error: null }) }) }),
    update: vi.fn((payload) => {
      updatePayloads.push(payload);
      return {
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: options.persistError ? null : { id: event.id },
                error: options.persistError ?? null,
              }),
            }),
          }),
        }),
      };
    }),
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
                    id: "550e8400-e29b-41d4-a716-446655440000",
                    storage_path: "projects/ana.png",
                    mime_type: "image/png",
                    purpose: "invitation",
                    usage_consent_at: "2026-09-18T12:00:00.000Z",
                    asset_intent: "hero",
                    display_order: null,
                    approved_alt: "Retrato de Ana",
                    approved_caption: null,
                    focal_point: "center",
                    crop_mode: "cover",
                    created_at: "2026-09-18T12:00:00.000Z",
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
  const brief = options.brief === false ? null : {
    definition_id: "brief-v2",
    definition_version: 2,
    revision: 4,
    title: "XV de Ana",
    summary: "Una noche especial",
    content: { visualPreferences: ["floral"], palette: ["tierra"], typography: "serif" },
  };
  const client = {
    from: vi.fn((table: string) => {
      if (table === "projects") return selectRow(project);
      if (table === "events") return events;
      if (table === "project_briefs") return selectRow(brief);
      if (table === "project_assets") return assets;
      throw new Error(`Unexpected table ${table}`);
    }),
  };
  return { client, updatePayloads };
}

vi.mock("@/lib/onboarding/correction", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/onboarding/correction")>();
  const { defaultConfig } = await import("@/templates/basic-event-v1/config");
  return {
    ...actual,
    buildCorrectedEventState: vi.fn((input: { answers: Record<string, string | boolean> }) => ({
      form_answers: input.answers,
      invitation_config: {
        ...defaultConfig,
        event: { ...defaultConfig.event, name: "XV de Ana", slug: "internal-event", type: "xv", date: "2026-10-03", time: "19:00", protagonists: "Ana" },
        hero: { ...defaultConfig.hero, title: "Ana" },
        location: { ...defaultConfig.location, name: "La Mansión", address: "Santa Elena" },
      },
    })),
  };
});

describe("buildAndPublishSharedRuntime", () => {
  beforeEach(() => vi.clearAllMocks());

  it("fails with an actionable error before Storage when the brief is missing", async () => {
    const { client } = sourceClient({ brief: false });
    getAuthorizedClient.mockResolvedValue(client);
    const { buildAndPublishSharedRuntime } = await import("./actions");

    const result = await buildAndPublishSharedRuntime("11111111-1111-4111-8111-111111111111");

    expect(result).toMatchObject({ success: false, code: "VALIDATION_ERROR", error: expect.stringContaining("brief") });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("pins source fingerprints and compensates copied media when persistence fails", async () => {
    const { client, updatePayloads } = sourceClient({ persistError: new Error("database unavailable") });
    getAuthorizedClient.mockResolvedValue(client);
    const remove = vi.fn().mockResolvedValue({ error: null });
    createServiceRoleClient.mockReturnValue({
      storage: {
        from: vi.fn().mockReturnValue({
          download: vi.fn().mockResolvedValue({ data: new Blob(["image"]), error: null }),
          upload: vi.fn().mockResolvedValue({ error: null }),
          remove,
        }),
      },
    });
    const { buildAndPublishSharedRuntime } = await import("./actions");

    const result = await buildAndPublishSharedRuntime("11111111-1111-4111-8111-111111111111");

    expect(result).toMatchObject({ success: false, code: "DB_ERROR", error: "database unavailable" });
    expect(remove).toHaveBeenCalledWith([expect.stringMatching(/^runtime\//)]);
    expect(updatePayloads[0]).toMatchObject({
      status: "published",
      runtime_draft: { provenance: { sources: {
        facts: { fingerprint: expect.stringMatching(/^[a-f0-9]{64}$/) },
        brief: { revision: 4, fingerprint: expect.stringMatching(/^[a-f0-9]{64}$/) },
        assets: { count: 1, fingerprint: expect.stringMatching(/^[a-f0-9]{64}$/) },
      } } },
      published_runtime: { assets: [expect.objectContaining({ path: expect.stringMatching(/^runtime\//) })] },
    });
    expect(fingerprintRuntimeSource).toHaveBeenCalledWith(expect.objectContaining({
      runtimeFacts: expect.objectContaining({
        event: expect.any(Object),
        protagonists: expect.any(Object),
        moments: expect.any(Object),
      }),
    }));
    expect(updatePayloads[0]).not.toHaveProperty("runtime_draft.runtimeFacts");
    expect(updatePayloads[0]).not.toHaveProperty("published_runtime.runtimeFacts");
  });
});
