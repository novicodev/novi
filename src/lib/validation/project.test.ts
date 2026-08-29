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

const base = {
  customer: {
    name: "Ana Pérez",
    email: "ana@example.com",
    phone: "+54 9 11 5555-0101",
  },
  packageId: "11111111-1111-4111-8111-111111111111",
  templateId: "22222222-2222-4222-8222-222222222222",
  event: {
    type: "boda",
    celebrant: "Ana y Luis",
    date: "2030-06-15",
    time: "19:30",
    location: "Salón Central",
  },
  invitationConfig: { hero: { title: "Nuestra boda" } },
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
        event: { ...base.event, type: "conference" },
      }).success,
    ).toBe(false);
    expect(
      CreateProjectDraftSchema.safeParse({
        ...base,
        event: { ...base.event, date: "2030-02-31" },
      }).success,
    ).toBe(false);
    expect(
      CreateProjectDraftSchema.safeParse({
        ...base,
        event: { ...base.event, time: "7:30 PM" },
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
  it("coerces empty optional strings to undefined and honeypot to empty string", () => {
    const input = CreateProjectDraftSchema.parse({
      ...base,
      customer: { name: "Ana", email: "", phone: "" },
      event: { ...base.event, celebrant: "", date: "", time: "", location: "" },
    });
    const normalized = normalizeCreateProjectDraftInput(input);
    expect(normalized.customer.email).toBeUndefined();
    expect(normalized.customer.phone).toBeUndefined();
    expect(normalized.event.celebrant).toBeUndefined();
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
  it("fills event identity into the blob and preserves hero", () => {
    const config = { hero: { title: "Nuestra boda", subtitle: "Ana & Luis" } };
    const out = hydrateEventConfig(config, base.event, {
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

describe("buildProjectDraftRpcParams", () => {
  const fullConfig = {
    event: { name: "", slug: "", type: "event" },
    hero: { title: "Nuestra boda", subtitle: "Ana & Luis" },
    countdown: { enabled: true, targetDate: null, title: null },
    gallery: [],
    location: { name: null, address: null, mapsUrl: null, description: null },
    rsvp: { enabled: true, text: null, whatsappNumber: null },
    theme: { primaryColor: "#a8763e" },
  };

  it("maps the payload to RPC params with a valid invitation_config blob", () => {
    const input = CreateProjectDraftSchema.parse({
      ...base,
      invitationConfig: fullConfig,
    });
    const params = buildProjectDraftRpcParams(input);
    expect(params.p_customer_name).toBe("Ana Pérez");
    expect(params.p_customer_email).toBe("ana@example.com");
    expect(params.p_package_id).toBe(base.packageId);
    expect(params.p_event_type).toBe("boda");
    expect(params.p_event_date).toBe("2030-06-15");
    const parsed = InvitationConfigSchema.safeParse(params.p_invitation_config);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.event.name).toBe("Ana Pérez");
      expect(parsed.data.event.slug).toBe("ana-perez-boda");
      expect(parsed.data.hero.title).toBe("Nuestra boda");
    }
  });

  it("sends nulls for absent optional fields", () => {
    const input = CreateProjectDraftSchema.parse({
      ...base,
      customer: { name: "Ana", email: "", phone: "" },
      event: { type: "boda", celebrant: "", date: "", time: "", location: "" },
      invitationConfig: fullConfig,
    });
    const params = buildProjectDraftRpcParams(input);
    expect(params.p_customer_email).toBeNull();
    expect(params.p_customer_phone).toBeNull();
    expect(params.p_event_celebrant).toBeNull();
    expect(params.p_event_date).toBeNull();
    expect(params.p_event_location).toBeNull();
  });

  it("leaves a config without core sections invalid (strict boundary is the action)", () => {
    const input = CreateProjectDraftSchema.parse({ ...base, invitationConfig: {} });
    const params = buildProjectDraftRpcParams(input);
    expect(InvitationConfigSchema.safeParse(params.p_invitation_config).success).toBe(false);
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