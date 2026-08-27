import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClient, getUser, from } = vi.hoisted(() => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient }));

import { createEvent, publishEvent, updateDraftConfig } from "./events";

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
