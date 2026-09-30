import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createClient, getUser, from, createServiceRoleClient, rpc } = vi.hoisted(() => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
  from: vi.fn(),
  createServiceRoleClient: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient, createServiceRoleClient }));
vi.mock("@/lib/commercial/project-access", () => ({ loadProjectCommercialAccess: vi.fn(async () => ({ onboardingCapabilities: [], production: false })) }));

import { createEvent, correctProjectEventAnswers, createProjectDraft, publishEvent, updateDraftConfig } from "./events";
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

// ── createProjectDraft (canonical answers path — WU-2, legacy branch gone) ──

const draftInput = {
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

  it("creates the draft via the service-role RPC v2 (canonical params + derived config)", async () => {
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
    const lastCall = rpc.mock.calls[rpc.mock.calls.length - 1] as [string, Record<string, unknown>];
    expect(lastCall[0]).toBe("create_project_draft");
    expect(lastCall[1]).toMatchObject({
      p_customer_name: "Ana Pérez",
      p_customer_email: "ana@example.com",
      p_package_id: draftInput.packageId,
      p_template_id: draftInput.templateId,
      p_event_type: "boda",
      // D5: coupleNames is B-canonical (never an A column) — the structured
      // `celebrant` column stays null when only coupleNames answers boda.
      p_event_celebrant: null,
      p_event_date: "2030-06-15",
      // Canonical answers persisted verbatim (normalized) as form_answers.
      // WU-3 trust boundary: the superseded base `celebrant` is STRIPPED
      // (coupleNames replaces it for boda) so the persisted tree is canonical.
      p_form_answers: {
        type: "boda",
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

  it("ignores a tampered activePath and never forwards route metadata to the RPC", async () => {
    rpc
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: { project_id: "p-1", event_id: "e-1", slug: "ana-perez-boda" }, error: null });
    const result = await createProjectDraft({ ...draftInput, activePath: ["forged-node"] });
    expect(result.success).toBe(true);
    const lastCall = rpc.mock.calls[rpc.mock.calls.length - 1] as [string, Record<string, unknown>];
    expect(lastCall[1]).not.toHaveProperty("activePath");
    expect(lastCall[1]).not.toHaveProperty("definitionVersion");
  });

  it("rejects a client definition id that is not the selected trusted template", async () => {
    const result = await createProjectDraft({ ...draftInput, definitionId: "old-definition" });
    expect(result).toMatchObject({ success: false, code: "INVALID_DEFINITION" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects invalid payloads and honeypot before touching the database", async () => {
    const invalid = await createProjectDraft({ ...draftInput, customer: { ...draftInput.customer, name: "A" } });
    expect(invalid).toMatchObject({ success: false, code: "VALIDATION_ERROR" });

    const abused = await createProjectDraft({ ...draftInput, honeypot: "filled" });
    expect(abused).toMatchObject({ success: false, code: "ABUSE_REJECTED" });

    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects invalid answers before touching the RPC (VALIDATION_ERROR)", async () => {
    const result = await createProjectDraft({
      ...draftInput,
      answers: { ...draftInput.answers, guestCount: "abc" },
    });
    expect(result).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(rpc).not.toHaveBeenCalled();
  });

  // ── PR-3 review hardening (H1): the required pass is enforced SERVER-SIDE ──
  // The public action relied on the wizard's client-side validateWizardTree;
  // the server now re-runs the same required pass over the canonical tree
  // before any guard/RPC work (boda protagonists are REQUIRED — user decision).

  it("rejects a boda draft without protagonists (server-side required pass) before the RPC", async () => {
    const result = await createProjectDraft({
      ...draftInput,
      answers: { type: "boda", date: "2030-06-15" }, // coupleNames missing
    });
    expect(result).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects a boda draft with an empty coupleNames (required pass is trim-aware) before the RPC", async () => {
    const result = await createProjectDraft({
      ...draftInput,
      answers: { type: "boda", coupleNames: "", date: "2030-06-15" },
    });
    expect(result).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("accepts a boda draft carrying only the superseded celebrant (converted to coupleNames at the trust boundary)", async () => {
    // H2 interplay: the canonicalization CONVERTS the superseded base answer
    // into coupleNames before the required pass — the protagonists survive and
    // the persisted tree is canonical.
    rpc
      .mockResolvedValueOnce({ data: true, error: null }) // rate limit
      .mockResolvedValueOnce({
        data: { project_id: "p-1", event_id: "e-1", slug: "ana-perez-boda" },
        error: null,
      });
    const result = await createProjectDraft({
      ...draftInput,
      answers: { type: "boda", celebrant: "Ana y Luis", date: "2030-06-15" },
    });
    expect(result).toMatchObject({ success: true });
    const lastCall = rpc.mock.calls[rpc.mock.calls.length - 1] as [string, Record<string, unknown>];
    expect(lastCall[1].p_form_answers).toEqual({
      type: "boda",
      coupleNames: "Ana y Luis",
      date: "2030-06-15",
    });
  });

  it("canonicalizes superseded answers at the trust boundary (boda tree with celebrant + coupleNames)", async () => {
    // A hostile/legacy caller submits BOTH the superseded base key and the
    // delta key. The transform precedence resolves them, but the PERSISTED
    // form_answers must be canonical — `celebrant` is stripped server-side
    // (WU-3 review carry: defense-in-depth, ADR-0008 invariant 1).
    rpc
      .mockResolvedValueOnce({ data: true, error: null }) // rate limit
      .mockResolvedValueOnce({
        data: { project_id: "p-1", event_id: "e-1", slug: "ana-perez-boda" },
        error: null,
      });
    const result = await createProjectDraft({
      ...draftInput,
      answers: {
        type: "boda",
        celebrant: "Ana y Luis", // superseded — must not persist
        coupleNames: "Ana y Luis",
        date: "2030-06-15",
      },
    });
    expect(result).toMatchObject({ success: true });
    const lastCall = rpc.mock.calls[rpc.mock.calls.length - 1] as [string, Record<string, unknown>];
    const formAnswers = lastCall[1].p_form_answers as Record<string, unknown>;
    expect(formAnswers).not.toHaveProperty("celebrant");
    expect(formAnswers).toMatchObject({
      type: "boda",
      coupleNames: "Ana y Luis",
      date: "2030-06-15",
    });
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

// ── correctProjectEventAnswers (WU-3, design D8, invitation-editor R1.1) ────
// The admin corrects the INPUT (answers/structured data); the action re-runs
// the SAME pure transforms and updates {form_answers, celebrant, date, time,
// location, invitation_config} atomically — invitation_config is NEVER
// hand-edited (unidirectional deterministic sync, ADR-0008 invariant 3).

const projectEventRow = {
  id: "event-1",
  slug: "ana-perez-boda",
  name: "Ana y Luis",
  type: "boda",
  template: "basic-event-v1",
  project_id: "project-1",
  projects: { template_id: "tpl-1", templates: { definition_ref: "basic-event-v1" } },
};

/** Mock the action's event fetch + the atomic update (chained from()). */
function mockEventCorrection(row: unknown) {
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

describe("correctProjectEventAnswers", () => {
  beforeEach(() => {
    from.mockReset();
    mockAdmin();
  });

  it("rejects a non-admin caller before any query", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: null });
    const result = await correctProjectEventAnswers("event-1", {});
    expect(result).toMatchObject({ success: false, code: "UNAUTHORIZED" });
    expect(from).not.toHaveBeenCalled();
  });

  it("re-derives the state via the SAME transforms and updates atomically", async () => {
    mockEventCorrection(projectEventRow);

    const result = await correctProjectEventAnswers("event-1", {
      type: "boda",
      coupleNames: "Ana y Luis",
      date: "2030-06-15",
      location: "Jardín",
      guestCount: "120",
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.form_answers).toMatchObject({ guestCount: "120", location: "Jardín" });
    expect(result.data.invitation_config.event.location).toBe("Jardín");
    expect(result.data.invitation_config.event.protagonists).toBe("Ana y Luis");

    // ONE atomic UPDATE writing INPUT + derived OUTPUT together.
    const updateCall = from.mock.results[1].value.update as ReturnType<typeof vi.fn>;
    expect(updateCall).toHaveBeenCalledTimes(1);
    const payload = updateCall.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.form_answers).toMatchObject({ guestCount: "120", location: "Jardín" });
    expect(payload.location).toBe("Jardín");
    expect(payload.celebrant).toBeNull(); // boda coupleNames is B-canonical
    expect(payload.invitation_config).toEqual(result.data.invitation_config);
    // The update targets the event row (eq chain).
    const eqMock = updateCall.mock.results[0].value.eq as ReturnType<typeof vi.fn>;
    expect(eqMock).toHaveBeenCalledWith("id", "event-1");
  });

  it("rejects legacy events (project_id null) — the editor stays their surface", async () => {
    mockEventCorrection({ ...projectEventRow, project_id: null, projects: null });
    const result = await correctProjectEventAnswers("event-1", {
      type: "boda",
      coupleNames: "Ana y Luis",
    });
    expect(result).toMatchObject({ success: false, code: "NOT_PROJECT_EVENT" });
    const updateCall = from.mock.results[1]?.value.update as ReturnType<typeof vi.fn> | undefined;
    expect(updateCall).toBeUndefined(); // no write on a legacy event
  });

  it("rejects invalid answers before any write (VALIDATION_ERROR)", async () => {
    mockEventCorrection(projectEventRow);
    const result = await correctProjectEventAnswers("event-1", {
      type: "boda",
      guestCount: "abc", // fails /^\d{1,5}$/
    });
    expect(result).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    const updateCall = from.mock.results[1]?.value.update as ReturnType<typeof vi.fn> | undefined;
    expect(updateCall).toBeUndefined();
  });

  // ── PR-3 review hardening (H1): the required pass is enforced SERVER-SIDE ──
  // The permissive EventFormAnswersSchema never blocks (D6); boda protagonists
  // are REQUIRED (user decision) and the wizard's client-side validateWizardTree
  // is not the enforcement point for a hostile/legacy caller. The action now
  // re-runs validateWizardTree over the canonical tree BEFORE any write.

  it("rejects a boda correction without protagonists (server-side required pass) before any write", async () => {
    mockEventCorrection(projectEventRow);
    const result = await correctProjectEventAnswers("event-1", {
      type: "boda",
      date: "2030-06-15", // coupleNames missing — protagonists are a boda essential
    });
    expect(result).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    const updateCall = from.mock.results[1]?.value.update as ReturnType<typeof vi.fn> | undefined;
    expect(updateCall).toBeUndefined();
  });

  it("rejects a boda correction with a whitespace-only coupleNames (required pass is trim-aware)", async () => {
    mockEventCorrection(projectEventRow);
    const result = await correctProjectEventAnswers("event-1", {
      type: "boda",
      coupleNames: "   ",
      date: "2030-06-15",
    });
    expect(result).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    const updateCall = from.mock.results[1]?.value.update as ReturnType<typeof vi.fn> | undefined;
    expect(updateCall).toBeUndefined();
  });

  it("accepts a non-boda correction with celebrant (base required satisfied)", async () => {
    mockEventCorrection({ ...projectEventRow, type: "otro" });
    const result = await correctProjectEventAnswers("event-1", {
      type: "otro",
      celebrant: "Martín",
      date: "2030-06-15",
    });
    expect(result.success).toBe(true);
    const updateCall = from.mock.results[1].value.update as ReturnType<typeof vi.fn>;
    expect(updateCall).toHaveBeenCalledTimes(1);
  });

  it("accepts a boda correction carrying only the superseded celebrant (converted to coupleNames, protagonists preserved)", async () => {
    mockEventCorrection(projectEventRow);
    const result = await correctProjectEventAnswers("event-1", {
      type: "boda",
      celebrant: "Ana y Luis", // superseded base — converted, not rejected
      date: "2030-06-15",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.form_answers).toEqual({
      type: "boda",
      coupleNames: "Ana y Luis",
      date: "2030-06-15",
    });
    expect(result.data.invitation_config.event.protagonists).toBe("Ana y Luis");
  });

  it("returns NOT_FOUND when the event row is missing", async () => {
    from.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        }),
      }),
    });
    const result = await correctProjectEventAnswers("event-1", { type: "boda" });
    expect(result).toMatchObject({ success: false, code: "NOT_FOUND" });
  });

  it("canonicalizes superseded answers at the trust boundary (boda + celebrant + coupleNames)", async () => {
    mockEventCorrection(projectEventRow);
    const result = await correctProjectEventAnswers("event-1", {
      type: "boda",
      celebrant: "Ana y Luis", // superseded — must not persist
      coupleNames: "Ana y Luis",
      date: "2030-06-15",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.form_answers).not.toHaveProperty("celebrant");
    expect(result.data.form_answers).toMatchObject({ coupleNames: "Ana y Luis" });
    expect(result.data.invitation_config.event.protagonists).toBe("Ana y Luis");
  });

  it("falls back to the project join ref when events.template is stale (template fix)", async () => {
    mockEventCorrection({
      ...projectEventRow,
      template: "stale-template-key", // pre-fix row
      projects: { template_id: "tpl-1", templates: { definition_ref: "editorial-calida-v1" } },
    });
    const result = await correctProjectEventAnswers("event-1", {
      type: "boda",
      coupleNames: "Ana y Luis",
      date: "2030-06-15",
      message: "Los esperamos",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    // Editorial defaultConfig merged — the join ref drove the transform.
    expect(JSON.stringify(result.data.invitation_config)).toContain("Los esperamos");
    expect((result.data.invitation_config.hero as { title?: string }).title ?? "").toBe("");
  });

  it("maps DB errors to a typed result without leaking details", async () => {
    from.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: projectEventRow, error: null }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: { code: "P0001", message: "secret db detail" } }),
      }),
    });
    const result = await correctProjectEventAnswers("event-1", {
      type: "boda",
      coupleNames: "Ana y Luis",
      date: "2030-06-15", // satisfies the required pass so the DB update is reached
    });
    expect(result).toMatchObject({ success: false, code: "DB_ERROR" });
    expect(JSON.stringify(result)).not.toContain("secret db detail");
  });
});
