import { describe, it, expect } from "vitest";
import {
  InvitationConfigSchema,
  publishableSchema,
} from "./invitation";
import { defaultConfig } from "@/templates/basic-event-v1/config";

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
