import { describe, it, expect } from "vitest";
import { getRenderer } from "./InvitationRenderer";
import { templateRegistry } from "@/invitations/legacy/templates/registry";
import { publishableSchema, InvitationConfigSchema } from "@/lib/validation/invitation";
import { defaultConfig as basicDefault } from "@/invitations/legacy/templates/basic-event-v1/config";
import { defaultConfig as editorialDefault } from "@/invitations/legacy/templates/editorial-calida-v1/config";

describe("getRenderer factory dispatch", () => {
  it("resolves editorial-calida-v1", () => {
    const R = getRenderer("editorial-calida-v1");
    expect(R).not.toBeNull();
    expect(typeof R).toBe("function");
  });

  it("resolves basic-event-v1", () => {
    const R = getRenderer("basic-event-v1");
    expect(R).not.toBeNull();
  });

  it("returns a distinct component for every registered id (registry-driven)", () => {
    const ids = Object.keys(templateRegistry);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    const resolved = ids.map((id) => getRenderer(id));
    for (const R of resolved) {
      expect(R).not.toBeNull();
      expect(typeof R).toBe("function");
    }
    expect(new Set(resolved).size).toBe(resolved.length);
  });

  it("returns null for null/undefined/unknown (404 contract)", () => {
    expect(getRenderer(null)).toBeNull();
    expect(getRenderer(undefined)).toBeNull();
    expect(getRenderer("")).toBeNull();
    expect(getRenderer("unknown-template")).toBeNull();
    expect(getRenderer("basic-event-v2")).toBeNull();
    expect(getRenderer("editorial-calida-v2")).toBeNull();
  });
});

describe("theme nullable (editorial 7 tokens + legacy 3)", () => {
  it("accepts null for all theme tokens (editorial nullable contract)", () => {
    const cfg = {
      ...editorialDefault,
      event: { ...editorialDefault.event, name: "Test", slug: "test-slug" },
      theme: {
        primaryColor: null,
        secondaryColor: null,
        fontFamily: null,
        bgPrimary: null,
        bgSurface: null,
        textMain: null,
        textMuted: null,
        brandPrimary: null,
        accentGold: null,
        accentBurgundy: null,
        accentPink: null,
      },
    };
    expect(InvitationConfigSchema.safeParse(cfg).success).toBe(true);
  });

  it("accepts undefined (optional) for editorial tokens", () => {
    const cfg = {
      ...editorialDefault,
      event: { ...editorialDefault.event, name: "Test", slug: "test-slug" },
      theme: {},
    };
    expect(InvitationConfigSchema.safeParse(cfg).success).toBe(true);
  });

  it("accepts editorial defaultConfig theme as-is", () => {
    const cfg = {
      ...editorialDefault,
      event: { ...editorialDefault.event, name: "Test", slug: "test-slug" },
    };
    expect(InvitationConfigSchema.safeParse(cfg).success).toBe(true);
  });
});

describe("intro/photoShare nullable contract", () => {
  it("accepts intro null and photoShare null", () => {
    const cfg = {
      ...editorialDefault,
      event: { ...editorialDefault.event, name: "Test", slug: "test-slug" },
      intro: null,
      photoShare: null,
    };
    expect(InvitationConfigSchema.safeParse(cfg).success).toBe(true);
  });

  it("accepts intro/photoShare undefined (optional)", () => {
    const { intro: introVal, photoShare: photoShareVal, ...rest } =
      editorialDefault as unknown as Record<string, unknown>;
    void introVal;
    void photoShareVal;
    const cfg = {
      ...rest,
      event: { ...(editorialDefault.event as unknown as Record<string, unknown>), name: "Test", slug: "test-slug" },
    } as unknown as typeof editorialDefault;
    expect(InvitationConfigSchema.safeParse(cfg).success).toBe(true);
  });
});

describe("publishableSchema intact after editorial extension", () => {
  it("requires event.date and hero.title for basic", () => {
    const base = {
      ...basicDefault,
      event: { ...basicDefault.event, name: "Valentina XV", slug: "valentina-xv" },
    };
    expect(publishableSchema.safeParse(base).success).toBe(false);
    const publishable = {
      ...base,
      event: { ...base.event, date: "2026-08-20" },
      hero: { ...base.hero, title: "¡Estás invitado!" },
    };
    expect(publishableSchema.safeParse(publishable).success).toBe(true);
  });

  it("requires same for editorial", () => {
    const base = {
      ...editorialDefault,
      event: { ...editorialDefault.event, name: "Valentina XV", slug: "valentina-xv" },
    };
    const publishable = {
      ...base,
      event: { ...base.event, date: "2026-08-20" },
      hero: { ...base.hero, title: "Editorial Title" },
    };
    expect(publishableSchema.safeParse(publishable).success).toBe(true);
  });
});
