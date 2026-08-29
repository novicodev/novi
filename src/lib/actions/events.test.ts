import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createClient, getUser, from, createServiceRoleClient, rpc } = vi.hoisted(() => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
  from: vi.fn(),
  createServiceRoleClient: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient, createServiceRoleClient }));

import { createEvent, createProjectDraft, publishEvent, updateDraftConfig } from "./events";
import { InvitationConfigSchema } from "@/lib/validation/invitation";

const validEvent = { name: "Demo", template: "basic-event-v1", type: "event" };

/** Chained query mock: from("events").select().eq().maybeSingle() / update().eq() */
function mockDb(row: unknown) {
  from.mockReturnValue({
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        maybeSingle: vi.fn().mockResolvedValue({ data: row, error: null }),
      }),
    }),
    update: vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ error: null }),
    }),
  });
}

/** Auth mocks that authorize an admin, so actions reach their DB logic. */
function mockAdmin() {
  getUser.mockResolvedValue({
    data: { user: { id: "user-1", app_metadata: { role: "admin" } } },
    error: null,
  });
  createClient.mockResolvedValue({ auth: { getUser }, from });
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("event actions authorization", () => {
  beforeEach(() => {
    getUser.mockResolvedValue({ data: { user: null }, error: null });
    createClient.mockResolvedValue({ auth: { getUser } });
  });

  it("rejects create before any event query or mutation for an anonymous caller", async () => {
    await expect(createEvent(validEvent)).resolves.toMatchObject({
      success: false,
      code: "UNAUTHORIZED",
    });
  });

  it("rejects update and publish for an authenticated user without admin authorization", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "user-1", app_metadata: {} } }, error: null });

    await expect(updateDraftConfig("event-1", {})).resolves.toMatchObject({
      success: false,
      code: "UNAUTHORIZED",
    });
    await expect(publishEvent("event-1")).resolves.toMatchObject({
      success: false,
      code: "UNAUTHORIZED",
    });
  });
});

/** Complete, schema-valid draft (all root sections present) with publishable fields. */
function completeDraft() {
  return {
    event: { name: "Publicable", slug: "publicable", type: "event", date: "2026-12-31" },
    hero: { title: "Bienvenidos" },
    countdown: { enabled: true, targetDate: null, title: null },
    gallery: [],
    location: { name: null, address: null, mapsUrl: null, description: null },
    rsvp: { enabled: true, text: null, whatsappNumber: null },
    theme: { primaryColor: null, secondaryColor: null, fontFamily: null },
  };
}

describe("updateDraftConfig — multi-issue validation errors (strict save boundary)", () => {
  beforeEach(() => {
    from.mockReset();
    mockAdmin();
  });

  it("returns ALL issues with paths for a draft with two invalid fields, without any DB write", async () => {
    // Complete draft broken in exactly two independent fields: empty event
    // name + gallery not an array.
    const invalidDraft = {
      ...completeDraft(),
      event: { ...completeDraft().event, name: "" },
      gallery: "not-an-array",
    };

    const result = await updateDraftConfig("event-1", invalidDraft);

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.code).toBe("VALIDATION_ERROR");
    if (!result.issues) {
      throw new Error("expected structured issues on the strict save boundary");
    }
    expect(result.issues).toHaveLength(2);

    const paths = result.issues.map((i) => i.path);
    expect(paths).toContain("event.name");
    expect(paths).toContain("gallery");
    expect(result.issues.every((i) => typeof i.message === "string" && i.message.length > 0)).toBe(true);

    // No write on failure: the events table is never touched.
    expect(from).not.toHaveBeenCalled();
  });

  it("still reports the single-message surface (error field) alongside issues", async () => {
    const result = await updateDraftConfig("event-1", {
      ...completeDraft(),
      event: { ...completeDraft().event, name: "" },
    });

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(typeof result.error).toBe("string");
    expect(result.error.length).toBeGreaterThan(0);
    expect(from).not.toHaveBeenCalled();
  });
});

describe("publishEvent — migrator at the draft read boundary", () => {
  beforeEach(() => {
    from.mockReset();
    mockAdmin();
  });

  it("migrates a v0 draft_config (no config_version, stray key) and persists a versioned published_config", async () => {
    const v0Draft = {
      ...completeDraft(),
      strayFutureKey: { whatever: true },
    };
    mockDb({ id: "event-1", draft_config: v0Draft });

    const result = await publishEvent("event-1");

    expect(result.success).toBe(true);

    const call = from.mock.calls.find(([table]) => table === "events");
    expect(call).toBeDefined();
    const updateMock = from.mock.results[0].value.update as ReturnType<typeof vi.fn>;
    expect(updateMock).toHaveBeenCalledTimes(1);
    const payload = updateMock.mock.calls[0][0] as {
      published_config: Record<string, unknown>;
    };
    expect(payload.published_config.config_version).toBe(1);
    expect(payload.published_config.strayFutureKey).toBeUndefined();
  });
});

// ── createProjectDraft (sprint1-sales-machine — WU-5) ─────────────────────

const fullConfig = {
  event: { name: "", slug: "", type: "event" },
  hero: { title: "Nuestra boda", subtitle: "Ana & Luis" },
  countdown: { enabled: true, targetDate: null, title: null },
  gallery: [],
  location: { name: null, address: null, mapsUrl: null, description: null },
  rsvp: { enabled: true, text: null, whatsappNumber: null },
  theme: { primaryColor: "#a8763e" },
};

const draftInput = {
  customer: { name: "Ana Pérez", email: "ana@example.com", phone: "+54 9 11 5555-0101" },
  packageId: "11111111-1111-4111-8111-111111111111",
  templateId: "22222222-2222-4222-8222-222222222222",
  event: { type: "boda", celebrant: "Ana y Luis", date: "2030-06-15", time: "19:30", location: "Salón Central" },
  invitationConfig: fullConfig,
  honeypot: "",
  idempotencyKey: "project-key-12345678",
};

describe("createProjectDraft", () => {
  beforeEach(() => {
    vi.stubEnv("SERVICE_REQUEST_HMAC_SECRET", "test-only-secret-with-enough-entropy");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:55321");
    rpc.mockReset();
    from.mockReset();
    from.mockImplementation((table: string) => {
      if (table === "service_requests") {
        // guard probe — identity marker answers
        return { select: vi.fn(() => ({ limit: vi.fn().mockResolvedValue({ error: null }) })) };
      }
      if (table === "templates") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { definition_ref: "basic-event-v1" },
                error: null,
              }),
            })),
          })),
        };
      }
      return { select: vi.fn() };
    });
    createServiceRoleClient.mockClear();
    createServiceRoleClient.mockReturnValue({ from, rpc } as never);
  });

  it("creates the draft via the service-role client and returns slug + link", async () => {
    rpc
      .mockResolvedValueOnce({ data: true, error: null }) // rate limit
      .mockResolvedValueOnce({
        data: { project_id: "p-1", event_id: "e-1", slug: "ana-perez-boda" },
        error: null,
      });
    const result = await createProjectDraft(draftInput);

    expect(result).toEqual({
      success: true,
      data: { projectId: "p-1", slug: "ana-perez-boda", secureDraftLink: "/ana-perez-boda" },
    });
    expect(createServiceRoleClient).toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith("consume_service_request_rate_limit", expect.objectContaining({
      p_fingerprint_hash: expect.stringMatching(/^[a-f0-9]{64}$/),
    }));
    expect(rpc).toHaveBeenLastCalledWith(
      "create_project_draft",
      expect.objectContaining({
        p_customer_name: "Ana Pérez",
        p_customer_email: "ana@example.com",
        p_package_id: draftInput.packageId,
        p_template_id: draftInput.templateId,
        p_event_type: "boda",
      }),
    );
  });

  it("rejects invalid payloads and honeypot before touching the database", async () => {
    const invalid = await createProjectDraft({ ...draftInput, customer: { ...draftInput.customer, name: "A" } });
    expect(invalid).toMatchObject({ success: false, code: "VALIDATION_ERROR" });

    const abused = await createProjectDraft({ ...draftInput, honeypot: "filled" });
    expect(abused).toMatchObject({ success: false, code: "ABUSE_REJECTED" });

    expect(rpc).not.toHaveBeenCalled();
  });

  it("fails safely when the HMAC secret is not configured", async () => {
    vi.stubEnv("SERVICE_REQUEST_HMAC_SECRET", "");
    const result = await createProjectDraft(draftInput);
    expect(result).toMatchObject({ success: false, code: "CONFIGURATION_ERROR" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("refuses to run outside the local stack (guard)", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abcdefgh.supabase.co");
    const result = await createProjectDraft(draftInput);
    expect(result).toMatchObject({ success: false, code: "GUARD_REJECTED" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects a definition_ref that is not a registry key", async () => {
    from.mockImplementationOnce(() => ({
      select: vi.fn(() => ({ limit: vi.fn().mockResolvedValue({ error: null }) })),
    }));
    from.mockImplementationOnce(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) })),
      })),
    }));
    const missing = await createProjectDraft(draftInput);
    expect(missing).toMatchObject({ success: false, code: "INVALID_TEMPLATE" });

    from.mockClear();
    from
      .mockImplementationOnce(() => ({
        select: vi.fn(() => ({ limit: vi.fn().mockResolvedValue({ error: null }) })),
      }))
      .mockImplementationOnce(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: { definition_ref: "bogus-template" }, error: null }),
          })),
        })),
      }));
    const bogus = await createProjectDraft(draftInput);
    expect(bogus).toMatchObject({ success: false, code: "INVALID_TEMPLATE" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns RATE_LIMITED and never calls the RPC", async () => {
    rpc.mockResolvedValueOnce({ data: false, error: null });
    const result = await createProjectDraft(draftInput);
    expect(result).toMatchObject({ success: false, code: "RATE_LIMITED" });
    expect(rpc).toHaveBeenCalledTimes(1); // only the limiter
  });

  it("returns a typed DB error instead of throwing raw RPC errors", async () => {
    rpc
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "secret database detail" } });
    const result = await createProjectDraft(draftInput);
    expect(result).toMatchObject({ success: false, code: "DB_ERROR" });
    expect(JSON.stringify(result)).not.toContain("secret database detail");
  });
});

// ── createProjectDraft v2 canonical branch (event-onboarding WU-1, task 1.15) ─

const canonicalDraftInput = {
  customer: { name: "Ana Pérez", email: "ana@example.com", phone: "+54 9 11 5555-0101" },
  packageId: "11111111-1111-4111-8111-111111111111",
  templateId: "22222222-2222-4222-8222-222222222222",
  answers: {
    type: "boda",
    celebrant: "Ana y Luis",
    date: "2030-06-15",
    time: "19:30",
    location: "Salón Central",
    guestCount: "120",
    coupleNames: "Ana y Luis",
  },
  honeypot: "",
  idempotencyKey: "project-key-12345678",
};

describe("createProjectDraft v2 canonical answers branch", () => {
  beforeEach(() => {
    vi.stubEnv("SERVICE_REQUEST_HMAC_SECRET", "test-only-secret-with-enough-entropy");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:55321");
    rpc.mockReset();
    from.mockReset();
    from.mockImplementation((table: string) => {
      if (table === "service_requests") {
        return { select: vi.fn(() => ({ limit: vi.fn().mockResolvedValue({ error: null }) })) };
      }
      if (table === "templates") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { definition_ref: "basic-event-v1" },
                error: null,
              }),
            })),
          })),
        };
      }
      return { select: vi.fn() };
    });
    createServiceRoleClient.mockClear();
    createServiceRoleClient.mockReturnValue({ from, rpc } as never);
  });

  it("creates the draft from canonical answers via RPC v2 (p_form_answers + derived config)", async () => {
    rpc
      .mockResolvedValueOnce({ data: true, error: null }) // rate limit
      .mockResolvedValueOnce({
        data: { project_id: "p-1", event_id: "e-1", slug: "ana-perez-boda" },
        error: null,
      });

    const result = await createProjectDraft(canonicalDraftInput);

    expect(result).toEqual({
      success: true,
      data: { projectId: "p-1", slug: "ana-perez-boda", secureDraftLink: "/ana-perez-boda" },
    });

    const lastCall = rpc.mock.calls[rpc.mock.calls.length - 1] as [string, Record<string, unknown>];
    expect(lastCall[0]).toBe("create_project_draft");
    // Guards intact + canonical params derived server-side (D7 pipeline).
    expect(lastCall[1]).toMatchObject({
      p_customer_name: "Ana Pérez",
      p_package_id: canonicalDraftInput.packageId,
      p_template_id: canonicalDraftInput.templateId,
      p_event_type: "boda",
      p_event_celebrant: "Ana y Luis",
      p_event_date: "2030-06-15",
      p_form_answers: {
        type: "boda",
        celebrant: "Ana y Luis",
        date: "2030-06-15",
        time: "19:30",
        location: "Salón Central",
        guestCount: "120",
        coupleNames: "Ana y Luis",
      },
    });
    // The derived projection passes the strict boundary (InvitationConfigSchema).
    const parsed = InvitationConfigSchema.safeParse(lastCall[1].p_invitation_config);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.event).toMatchObject({ name: "Ana Pérez", type: "boda", date: "2030-06-15" });
      expect(parsed.data.hero.title).toBe(""); // template default untouched
    }
  });

  it("rejects invalid answers before touching the RPC (VALIDATION_ERROR)", async () => {
    const result = await createProjectDraft({
      ...canonicalDraftInput,
      answers: { ...canonicalDraftInput.answers, guestCount: "abc" },
    });
    expect(result).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("keeps honeypot rejection for the canonical branch (abuse guard intact)", async () => {
    const result = await createProjectDraft({ ...canonicalDraftInput, honeypot: "filled" });
    expect(result).toMatchObject({ success: false, code: "ABUSE_REJECTED" });
    expect(rpc).not.toHaveBeenCalled();
  });
});