import { afterEach, describe, expect, it, vi } from "vitest";
import { InvitationConfigSchema } from "./invitation";
import {
  applyConfigEdit,
  buildProjectDraftRpcParams,
  CreateProjectDraftSchema,
  fingerprintSource,
  hydrateEventConfig,
  isLoopbackUrl,
  normalizeCreateProjectDraftInput,
} from "./project";

/** Canonical answers-only payload (WU-2: the legacy branch is gone). */
const base = {
  customer: {
    name: "Ana Pérez",
    email: "ana@example.com",
    phone: "+54 9 11 5555-0101",
  },
  packageId: "11111111-1111-4111-8111-111111111111",
  templateId: "22222222-2222-4222-8222-222222222222",
  answers: {
    type: "boda",
    celebrant: "Ana y Luis",
    date: "2030-06-15",
    time: "19:30",
    location: "Salón Central",
  },
  honeypot: "",
  idempotencyKey: "project-key-12345678",
} as const;

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("CreateProjectDraftSchema", () => {
  it("parses a valid payload and trims customer name", () => {
    const result = CreateProjectDraftSchema.safeParse({
      ...base,
      customer: { ...base.customer, name: "  Ana Pérez  " },
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.customer.name).toBe("Ana Pérez");
  });

  it("rejects markup and empty customer name", () => {
    expect(
      CreateProjectDraftSchema.safeParse({
        ...base,
        customer: { ...base.customer, name: "<script>alert(1)</script>" },
      }).success,
    ).toBe(false);
    expect(
      CreateProjectDraftSchema.safeParse({
        ...base,
        customer: { ...base.customer, name: "A" },
      }).success,
    ).toBe(false);
  });

  it("rejects an invalid email and a too-short phone", () => {
    expect(
      CreateProjectDraftSchema.safeParse({
        ...base,
        customer: { ...base.customer, email: "not-an-email" },
      }).success,
    ).toBe(false);
    expect(
      CreateProjectDraftSchema.safeParse({
        ...base,
        customer: { ...base.customer, phone: "12" },
      }).success,
    ).toBe(false);
  });

  it("rejects non-uuid package/template ids", () => {
    expect(
      CreateProjectDraftSchema.safeParse({ ...base, packageId: "basico" }).success,
    ).toBe(false);
    expect(
      CreateProjectDraftSchema.safeParse({ ...base, templateId: "basic-event" }).success,
    ).toBe(false);
  });

  it("rejects unknown event type, impossible date and malformed time", () => {
    expect(
      CreateProjectDraftSchema.safeParse({
        ...base,
        answers: { ...base.answers, type: "conference" },
      }).success,
    ).toBe(false);
    expect(
      CreateProjectDraftSchema.safeParse({
        ...base,
        answers: { ...base.answers, date: "2030-02-31" },
      }).success,
    ).toBe(false);
    expect(
      CreateProjectDraftSchema.safeParse({
        ...base,
        answers: { ...base.answers, time: "7:30 PM" },
      }).success,
    ).toBe(false);
  });

  it("rejects a missing or malformed idempotency key", () => {
    const { idempotencyKey, ...withoutKey } = base;
    expect(idempotencyKey).toBeTruthy(); // fixture sanity: base carries a valid key
    expect(CreateProjectDraftSchema.safeParse(withoutKey).success).toBe(false);
    expect(
      CreateProjectDraftSchema.safeParse({ ...base, idempotencyKey: "short" }).success,
    ).toBe(false);
  });
});

describe("normalizeCreateProjectDraftInput", () => {
  it("coerces empty optional customer strings to undefined and honeypot to empty string", () => {
    const input = CreateProjectDraftSchema.parse({
      ...base,
      customer: { name: "Ana", email: "", phone: "" },
    });
    const normalized = normalizeCreateProjectDraftInput(input);
    expect(normalized.customer.email).toBeUndefined();
    expect(normalized.customer.phone).toBeUndefined();
    expect(normalized.answers).toEqual(input.answers);
    expect(normalized.honeypot).toBe("");
  });
});

describe("fingerprintSource", () => {
  it("uses the trimmed lowercased email when present", () => {
    const input = CreateProjectDraftSchema.parse(base);
    expect(fingerprintSource(input, "a".repeat(64))).toBe("ana@example.com");
  });

  it("falls back to the idempotency hash when the customer has no email", () => {
    const input = CreateProjectDraftSchema.parse({
      ...base,
      customer: { name: "Ana", email: "", phone: "" },
    });
    expect(fingerprintSource(input, "hash-abc")).toBe("key:hash-abc");
  });
});

describe("hydrateEventConfig", () => {
  const legacyEvent = {
    type: "boda",
    celebrant: "Ana y Luis",
    date: "2030-06-15",
    time: "19:30",
    location: "Salón Central",
  };

  it("fills event identity into the blob and preserves hero", () => {
    const config = { hero: { title: "Nuestra boda", subtitle: "Ana & Luis" } };
    const out = hydrateEventConfig(config, legacyEvent, {
      name: "Ana Pérez",
      slug: "ana-perez-boda",
    });
    expect(out.hero).toEqual(config.hero);
    expect(out.event).toMatchObject({
      name: "Ana Pérez",
      slug: "ana-perez-boda",
      type: "boda",
      date: "2030-06-15",
      time: "19:30",
      location: "Salón Central",
    });
  });
});

describe("applyConfigEdit", () => {
  it("shallow-merges a section and preserves untouched keys", () => {
    const config = {
      hero: { title: "Título", subtitle: "Subtítulo", image: null },
      gallery: ["a.png"],
    } as Parameters<typeof applyConfigEdit>[0];
    const next = applyConfigEdit(config, "hero", { title: "Nuevo" });
    expect(next.hero).toEqual({ title: "Nuevo", subtitle: "Subtítulo", image: null });
    expect(next.gallery).toEqual(["a.png"]);
    expect(config.hero.title).toBe("Título"); // immutable — original untouched
  });
});

describe("isLoopbackUrl", () => {
  it("accepts loopback hosts and rejects hosted URLs", () => {
    expect(isLoopbackUrl("http://127.0.0.1:55321")).toBe(true);
    expect(isLoopbackUrl("http://localhost:55321")).toBe(true);
    expect(isLoopbackUrl("http://[::1]:55321")).toBe(true);
    expect(isLoopbackUrl("https://abcdefgh.supabase.co")).toBe(false);
    expect(isLoopbackUrl("not-a-url")).toBe(false);
  });
});

// ── v2 answers/legacy XOR union (event-onboarding WU-1, tasks 1.13/1.14) ────

const basicDefaultConfig = {
  event: { name: "", slug: "", type: "event", date: null, time: null, location: null, description: null, protagonists: null },
  hero: { title: "", subtitle: null, image: null },
  countdown: { enabled: true, targetDate: null, title: null },
  gallery: [],
  location: { name: null, address: null, mapsUrl: null, description: null },
  rsvp: { enabled: true, text: null, whatsappNumber: null },
  theme: { primaryColor: "#a8763e" },
  config_version: 1,
} as const;

const canonicalBase = {
  customer: {
    name: "Ana Pérez",
    email: "ana@example.com",
    phone: "+54 9 11 5555-0101",
  },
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
    rsvp: true,
  },
  honeypot: "",
  idempotencyKey: "project-key-12345678",
} as const;

describe("CreateProjectDraftSchema v2 — answers-only intake", () => {
  it("accepts a canonical answers payload", () => {
    const result = CreateProjectDraftSchema.safeParse(canonicalBase);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.answers).toMatchObject({
        type: "boda",
        guestCount: "120",
        coupleNames: "Ana y Luis",
        rsvp: true,
      });
      expect(result.data.event).toBeUndefined();
    }
  });

  it("accepts additive draft metadata without making route claims canonical", () => {
    const result = CreateProjectDraftSchema.safeParse({
      ...canonicalBase,
      definitionId: "basic-event-v1",
      definitionVersion: 7,
      activePath: ["forged-node"],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.definitionVersion).toBe(7);
      expect(result.data.activePath).toEqual(["forged-node"]);
    }
  });

  it("rejects the legacy payload (event + invitationConfig) — legacy branch removed (WU-2)", () => {
    const legacy = {
      customer: canonicalBase.customer,
      packageId: canonicalBase.packageId,
      templateId: canonicalBase.templateId,
      event: { type: "boda", celebrant: "Ana y Luis", date: "2030-06-15" },
      invitationConfig: { hero: { title: "Nuestra boda" } },
      honeypot: "",
      idempotencyKey: "project-key-12345678",
    };
    const result = CreateProjectDraftSchema.safeParse(legacy);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) => issue.message.includes("Legacy event fields are no longer accepted")),
        "the legacy rejection must name the removed branch",
      ).toBe(true);
    }
  });

  it("rejects a payload carrying legacy event fields alongside answers", () => {
    expect(
      CreateProjectDraftSchema.safeParse({
        ...canonicalBase,
        event: { type: "boda", celebrant: "Ana y Luis", date: "2030-06-15" },
      }).success,
    ).toBe(false);
  });

  it("rejects a payload without answers (answers are required)", () => {
    const { answers: _answers, ...withoutAnswers } = canonicalBase;
    void _answers; // destructured to assert the omission, not used further
    expect(CreateProjectDraftSchema.safeParse(withoutAnswers).success).toBe(false);
  });

  it("rejects invalid answers at the schema boundary (bad guestCount)", () => {
    expect(
      CreateProjectDraftSchema.safeParse({
        ...canonicalBase,
        answers: { ...canonicalBase.answers, guestCount: "abc" },
      }).success,
    ).toBe(false);
  });

  it("normalizes the canonical branch without touching event (undefined stays undefined)", () => {
    const input = CreateProjectDraftSchema.parse(canonicalBase);
    const normalized = normalizeCreateProjectDraftInput(input);
    expect(normalized.answers).toEqual(input.answers);
    expect(normalized.event).toBeUndefined();
    expect(normalized.honeypot).toBe("");
  });
});

describe("CreateProjectDraftSchema v2 — refine 3 (form ≠ editor boundary)", () => {
  it("parses a canonical payload (answers, no legacy invitationConfig/event)", () => {
    const result = CreateProjectDraftSchema.safeParse(canonicalBase);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.answers).toBeDefined();
      expect(result.data.event).toBeUndefined();
      expect(result.data.invitationConfig).toBeUndefined();
    }
  });

  it("rejects the SAME payload once invitationConfig is added (transform-only writer)", () => {
    const result = CreateProjectDraftSchema.safeParse({
      ...canonicalBase,
      invitationConfig: { hero: { title: "Nuestra boda" } },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) =>
          issue.message.includes("Answers input must not carry invitationConfig"),
        ),
        "refine 3 must name the form≠editor rejection",
      ).toBe(true);
    }
  });

  it("rejects the legacy payload (event + invitationConfig) — no second intake path", () => {
    const result = CreateProjectDraftSchema.safeParse({
      customer: canonicalBase.customer,
      packageId: canonicalBase.packageId,
      templateId: canonicalBase.templateId,
      event: { type: "boda", celebrant: "Ana y Luis", date: "2030-06-15" },
      invitationConfig: { hero: { title: "Nuestra boda" } },
      honeypot: "",
      idempotencyKey: "project-key-12345678",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) =>
          issue.message.includes("Legacy event fields are no longer accepted"),
        ),
        "refine 3 must name the legacy-branch rejection",
      ).toBe(true);
    }
  });
});

describe("buildProjectDraftRpcParams v2", () => {
  it("maps a canonical answers payload to v2 params (derived cols + config + p_form_answers)", () => {
    const input = CreateProjectDraftSchema.parse(canonicalBase);
    const params = buildProjectDraftRpcParams(input, basicDefaultConfig as never);

    expect(params.p_customer_name).toBe("Ana Pérez");
    expect(params.p_package_id).toBe(canonicalBase.packageId);
    expect(params.p_event_type).toBe("boda");
    expect(params.p_event_celebrant).toBe("Ana y Luis");
    expect(params.p_event_date).toBe("2030-06-15");
    expect(params.p_event_time).toBe("19:30");
    expect(params.p_event_location).toBe("Salón Central");
    // Canonical answers persisted verbatim (normalized).
    expect(params.p_form_answers).toEqual({
      type: "boda",
      celebrant: "Ana y Luis",
      date: "2030-06-15",
      time: "19:30",
      location: "Salón Central",
      guestCount: "120",
      coupleNames: "Ana y Luis",
      rsvp: true,
    });
    // Derived projection passes the strict boundary with identity hydrated.
    const parsed = InvitationConfigSchema.safeParse(params.p_invitation_config);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.event).toMatchObject({
        name: "Ana Pérez",
        type: "boda",
        date: "2030-06-15",
        protagonists: "Ana y Luis", // coupleNames wins over celebrant
      });
      expect(parsed.data.rsvp.enabled).toBe(true);
      expect(parsed.data.hero.title).toBe(""); // template default untouched
    }
  });

  it("throws when a canonical payload has no template default config (fail fast)", () => {
    const input = CreateProjectDraftSchema.parse(canonicalBase);
    expect(() => buildProjectDraftRpcParams(input)).toThrow(/templateDefaultConfig/i);
  });

  it("guards a type-less answers tree with the otro fallback (RPC slug never NULL)", () => {
    const input = CreateProjectDraftSchema.parse({
      ...canonicalBase,
      answers: { celebrant: "Luis" }, // no type key (permissive schema allows it)
    });
    const params = buildProjectDraftRpcParams(input, basicDefaultConfig as never);
    expect(params.p_event_type).toBe("otro");
    const parsed = InvitationConfigSchema.safeParse(params.p_invitation_config);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.event.type).toBe("otro");
  });
});
