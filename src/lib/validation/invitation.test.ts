import { describe, it, expect } from "vitest";
import {
  CURRENT_CONFIG_VERSION,
  InvitationConfigSchema,
  publishableSchema,
  themeSchema,
} from "./invitation";
import { defaultConfig } from "@/invitations/legacy/templates/basic-event-v1/config";

const validBase = {
  ...defaultConfig,
  event: { ...defaultConfig.event, name: "Valentina XV", slug: "valentina-xv" },
};

describe("InvitationConfigSchema", () => {
  it("accepts a merged valid config (defaultConfig + identity)", () => {
    const result = InvitationConfigSchema.safeParse(validBase);
    expect(result.success).toBe(true);
  });

  it("rejects gallery >12", () => {
    const config = {
      ...validBase,
      gallery: Array.from({ length: 13 }, (_, i) => `https://example.com/${i}.jpg`),
    };
    const result = InvitationConfigSchema.safeParse(config);
    expect(result.success).toBe(false);
  });

  it("accepts gallery exactly 12", () => {
    const config = {
      ...validBase,
      gallery: Array.from({ length: 12 }, (_, i) => `https://example.com/${i}.jpg`),
    };
    const result = InvitationConfigSchema.safeParse(config);
    expect(result.success).toBe(true);
  });

  it("coerces optional nullable fields", () => {
    const config = {
      ...validBase,
      event: { ...validBase.event, date: null, time: null },
      hero: { ...validBase.hero, subtitle: null, image: null },
    };
    const result = InvitationConfigSchema.safeParse(config);
    expect(result.success).toBe(true);
  });

  it("rejects raw defaultConfig with empty name/slug (draft seed without identity)", () => {
    const result = InvitationConfigSchema.safeParse(defaultConfig);
    expect(result.success).toBe(false);
  });
});

describe("config_version (PR-3 migration contract)", () => {
  it("defaults an un-versioned blob to 1", () => {
    const unVersioned = {
      ...validBase,
      event: { ...validBase.event, name: "Sin versión", slug: "sin-version" },
    };
    delete (unVersioned as { config_version?: number }).config_version;

    const result = InvitationConfigSchema.safeParse(unVersioned);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.config_version).toBe(1);
    }
  });

  it("preserves an explicit config_version from the blob", () => {
    const versioned = { ...validBase, config_version: 1 };
    const result = InvitationConfigSchema.safeParse(versioned);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.config_version).toBe(1);
    }
  });

  it("exports CURRENT_CONFIG_VERSION from the schema module (schema owns current)", () => {
    expect(CURRENT_CONFIG_VERSION).toBe(1);
  });

  it("keeps CURRENT_CONFIG_VERSION an integer (forward-only chain versions)", () => {
    expect(Number.isInteger(CURRENT_CONFIG_VERSION)).toBe(true);
  });
});

describe("themeSchema (14 tokens: 11 editorial + typography trio)", () => {
  const TOKENS = [
    "primaryColor",
    "secondaryColor",
    "fontFamily",
    "bgPrimary",
    "bgSurface",
    "textMain",
    "textMuted",
    "brandPrimary",
    "accentGold",
    "accentBurgundy",
    "accentPink",
    "fontSerif",
    "fontSans",
    "fontScript",
  ] as const;

  it("declares exactly the 14 editorial tokens", () => {
    expect(Object.keys(themeSchema.shape).sort()).toEqual([...TOKENS].sort());
  });

  it("every token is nullable-optional (additive back-compat)", () => {
    for (const token of TOKENS) {
      expect(themeSchema.shape[token].isNullable()).toBe(true);
    }
  });
});

describe("backward compatibility (additive schema evolution)", () => {
  it("an old v0-shaped blob (theme partially null) validates without migration", () => {
    const oldBlob = {
      event: { name: "Evento viejo", slug: "evento-viejo", type: "event" },
      hero: { title: "Título viejo" },
      countdown: { enabled: true },
      gallery: [],
      location: {},
      rsvp: { enabled: true },
      theme: { primaryColor: "#111827" },
    };

    const result = InvitationConfigSchema.safeParse(oldBlob);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.theme.primaryColor).toBe("#111827");
      expect(result.data.theme.accentGold).toBeUndefined();
      expect(result.data.config_version).toBe(1);
    }
  });

  it("a stray unknown key does not break validation (permissive render semantics)", () => {
    const withStrayKey = {
      ...validBase,
      someFutureKey: { nested: "value" },
    };
    const result = InvitationConfigSchema.safeParse(withStrayKey);
    expect(result.success).toBe(true);
    if (result.success) {
      expect((result.data as Record<string, unknown>).someFutureKey).toBeUndefined();
    }
  });
});

describe("publishableSchema", () => {
  it("requires event.date and hero.title", () => {
    const withoutDate = {
      ...validBase,
      event: { ...validBase.event, date: null },
      hero: { ...validBase.hero, title: "Título OK" },
    };
    expect(publishableSchema.safeParse(withoutDate).success).toBe(false);

    const withoutTitle = {
      ...validBase,
      event: { ...validBase.event, date: "2026-08-20" },
      hero: { ...validBase.hero, title: "" },
    };
    expect(publishableSchema.safeParse(withoutTitle).success).toBe(false);

    const whitespaceTitle = {
      ...validBase,
      event: { ...validBase.event, date: "2026-08-20" },
      hero: { ...validBase.hero, title: "   " },
    };
    expect(publishableSchema.safeParse(whitespaceTitle).success).toBe(false);
  });

  it("accepts when both present", () => {
    const publishable = {
      ...validBase,
      event: { ...validBase.event, date: "2026-08-20" },
      hero: { ...validBase.hero, title: "¡Estás invitado!" },
    };
    expect(publishableSchema.safeParse(publishable).success).toBe(true);
  });

  it("reports PUBLISH_VALIDATION_FAILED message", () => {
    const bad = {
      ...validBase,
      event: { ...validBase.event, date: null },
      hero: { ...validBase.hero, title: "" },
    };
    const result = publishableSchema.safeParse(bad);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toMatch(/Publish requires/);
    }
  });
});
