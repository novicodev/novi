import { describe, expect, it } from "vitest";
import type { InvitationConfig } from "@/lib/validation/invitation";
import type { FieldDefinition } from "@/lib/editor/definitions";
import { basicEventV1Definitions } from "@/invitations/legacy/templates/basic-event-v1/definitions";
import { editorialCalidaV1Definitions } from "@/invitations/legacy/templates/editorial-calida-v1/definitions";

/**
 * Field value semantics (spec: schema-driven-editor — Field Value Semantics).
 * resolveFieldValue/commitFieldValue are pure: display walks path → fallbackKey
 * → displayFallback; commit coerces "" → null iff the field's nullable flag,
 * so the JSON-deep-equal isDirty check stays sound (no false dirty, no "" blobs).
 */

async function loadFieldValues() {
  return import("./fieldValues");
}
async function loadControls() {
  return import("./controls");
}

function field(overrides: Partial<FieldDefinition>): FieldDefinition {
  return {
    path: "event.protagonists",
    label: "x",
    control: "text",
    nullable: true,
    ...overrides,
  } as FieldDefinition;
}

const baseConfig: InvitationConfig = {
  event: {
    name: "",
    slug: "",
    type: "event",
    date: "2026-12-31",
    time: "18:00",
    location: null,
    description: null,
    protagonists: null,
  },
  hero: { title: "", subtitle: null, image: null },
  countdown: { enabled: true, targetDate: null, title: null },
  gallery: [],
  location: { name: null, address: null, mapsUrl: null, description: null },
  rsvp: { enabled: true, text: null, whatsappNumber: null },
  theme: {
    primaryColor: null,
    secondaryColor: null,
    fontFamily: null,
  },
  config_version: 1,
};

// ── resolveFieldValue ─────────────────────────────────────────────────────

describe("resolveFieldValue", () => {
  it("shows the fallbackKey cross-field default when the target is null (targetDate ← event.date)", async () => {
    const { resolveFieldValue } = await loadFieldValues();
    const targetDate = field({
      path: "countdown.targetDate",
      control: "date",
      fallbackKey: "event.date",
    });
    expect(resolveFieldValue(baseConfig, targetDate)).toBe("2026-12-31");
  });

  it("prefers the field's own value over the fallbackKey", async () => {
    const { resolveFieldValue } = await loadFieldValues();
    const config: InvitationConfig = {
      ...baseConfig,
      countdown: { ...baseConfig.countdown, targetDate: "2027-01-15" },
    };
    const targetDate = field({
      path: "countdown.targetDate",
      control: "date",
      fallbackKey: "event.date",
    });
    expect(resolveFieldValue(config, targetDate)).toBe("2027-01-15");
  });

  it("returns empty string when null and no fallback applies (fontFamily)", async () => {
    const { resolveFieldValue } = await loadFieldValues();
    const fontFamily = field({ path: "theme.fontFamily", control: "text" });
    expect(resolveFieldValue(baseConfig, fontFamily)).toBe("");
  });

  it("applies the color displayFallback literal when null", async () => {
    const { resolveFieldValue } = await loadFieldValues();
    const primaryColor = field({
      path: "theme.primaryColor",
      control: "color",
      displayFallback: "#111827",
    });
    expect(resolveFieldValue(baseConfig, primaryColor)).toBe("#111827");
  });

  it("resolves null-safe through optional sections (intro may be null)", async () => {
    const { resolveFieldValue } = await loadFieldValues();
    const story = field({ path: "intro.story", control: "textarea" });
    const config = { ...baseConfig, intro: null } as InvitationConfig;
    expect(resolveFieldValue(config, story)).toBe("");
    const setConfig: InvitationConfig = {
      ...baseConfig,
      intro: { story: "Una historia", guestLabel: null },
    };
    expect(resolveFieldValue(setConfig, story)).toBe("Una historia");
  });

  it("commits non-nullable text raw: event.name and hero.title keep '' (no null)", async () => {
    const { commitFieldValue } = await loadFieldValues();
    const name = field({ path: "event.name", nullable: false });
    const title = field({ path: "hero.title", nullable: false });
    expect(commitFieldValue(name, "")).toBe("");
    expect(commitFieldValue(title, "Valentina XV")).toBe("Valentina XV");
  });

  it("coerces empty string → null exactly when the nullable flag is set", async () => {
    const { commitFieldValue } = await loadFieldValues();
    const protagonists = field({ path: "event.protagonists", nullable: true });
    const subtitle = field({ path: "hero.subtitle", nullable: true });
    expect(commitFieldValue(protagonists, "")).toBeNull();
    expect(commitFieldValue(subtitle, "")).toBeNull();
    expect(commitFieldValue(protagonists, "Valentina")).toBe("Valentina");
  });

  it("coerces cleared date fields to null (nullable date)", async () => {
    const { commitFieldValue } = await loadFieldValues();
    const date = field({ path: "event.date", control: "date", nullable: true });
    expect(commitFieldValue(date, "")).toBeNull();
    expect(commitFieldValue(date, "2026-12-31")).toBe("2026-12-31");
  });

  it("passes toggle booleans through untouched (no string coercion)", async () => {
    const { commitFieldValue } = await loadFieldValues();
    const enabled = field({ path: "countdown.enabled", control: "toggle", nullable: false });
    expect(commitFieldValue(enabled, true)).toBe(true);
    expect(commitFieldValue(enabled, false)).toBe(false);
  });
});

// ── readAtPath bare root-scalar keys (musicUrl — task 2.8/2.10) ────────────

describe("readAtPath — bare root-scalar keys", () => {
  it("reads a root scalar directly when the path has no dot (musicUrl)", async () => {
    const { readAtPath } = await loadFieldValues();
    const config = {
      ...baseConfig,
      musicUrl: "https://cdn.example.com/track.mp3",
    } as InvitationConfig;
    expect(readAtPath(config, "musicUrl")).toBe("https://cdn.example.com/track.mp3");
  });

  it("returns null for an explicitly nulled root scalar (not undefined)", async () => {
    const { readAtPath } = await loadFieldValues();
    const config = { ...baseConfig, musicUrl: null } as InvitationConfig;
    expect(readAtPath(config, "musicUrl")).toBeNull();
  });

  it("keeps dot paths intact (section.key still resolves)", async () => {
    const { readAtPath } = await loadFieldValues();
    expect(readAtPath(baseConfig, "event.date")).toBe("2026-12-31");
    expect(readAtPath(baseConfig, "theme.fontFamily")).toBeNull();
  });

  it("resolves a bare musicUrl field through resolveFieldValue", async () => {
    const { resolveFieldValue } = await loadFieldValues();
    const musicUrl = field({ path: "musicUrl", nullable: true });
    const config = {
      ...baseConfig,
      musicUrl: "https://cdn.example.com/track.mp3",
    } as InvitationConfig;
    expect(resolveFieldValue(config, musicUrl)).toBe("https://cdn.example.com/track.mp3");
  });

  it("commits musicUrl with nullable semantics (cleared → null, kept → raw)", async () => {
    const { commitFieldValue } = await loadFieldValues();
    const musicUrl = field({ path: "musicUrl", nullable: true });
    expect(commitFieldValue(musicUrl, "")).toBeNull();
    expect(commitFieldValue(musicUrl, "https://cdn.example.com/track.mp3")).toBe(
      "https://cdn.example.com/track.mp3"
    );
  });
});

// ── resolveSelectOptions (select machinery — task 3.3/3.5) ────────────────

describe("resolveSelectOptions", () => {
  it("returns the declared options when the field carries them", async () => {
    const { resolveSelectOptions } = await loadFieldValues();
    const variant = field({
      path: "theme.fontScript",
      control: "select",
      options: [
        { label: "Great Vibes", value: "Great Vibes" },
        { label: "Parisienne", value: "Parisienne" },
      ],
    });
    expect(resolveSelectOptions(variant, baseConfig).options).toEqual([
      { label: "Great Vibes", value: "Great Vibes" },
      { label: "Parisienne", value: "Parisienne" },
    ]);
  });

  it("returns an empty option list when no options are declared", async () => {
    const { resolveSelectOptions } = await loadFieldValues();
    const plain = field({ path: "theme.fontScript", control: "select" });
    expect(resolveSelectOptions(plain, baseConfig).options).toEqual([]);
  });

  it("resolves the current config value through the generic resolver", async () => {
    const { resolveSelectOptions } = await loadFieldValues();
    const variant = field({
      path: "theme.fontScript",
      control: "select",
      options: [
        { label: "Great Vibes", value: "Great Vibes" },
        { label: "Parisienne", value: "Parisienne" },
      ],
    });
    const config: InvitationConfig = {
      ...baseConfig,
      theme: { ...baseConfig.theme, fontScript: "Parisienne" },
    };
    expect(resolveSelectOptions(variant, config).value).toBe("Parisienne");
  });

  it("resolves an empty value when the config leaf is null (dropdown shows empty option)", async () => {
    const { resolveSelectOptions } = await loadFieldValues();
    const variant = field({
      path: "theme.fontScript",
      control: "select",
      nullable: true,
      options: [{ label: "Parisienne", value: "Parisienne" }],
    });
    expect(resolveSelectOptions(variant, baseConfig).value).toBe("");
  });

  it("passes the field placeholder through for the empty-option label", async () => {
    const { resolveSelectOptions } = await loadFieldValues();
    const variant = field({
      path: "theme.fontScript",
      control: "select",
      placeholder: "Elegir variante",
    });
    expect(resolveSelectOptions(variant, baseConfig).placeholder).toBe("Elegir variante");
  });
});

// ── CONTROL_BEHAVIOR table ────────────────────────────────────────────────

describe("CONTROL_BEHAVIOR", () => {
  it("has an entry for every control in CONTROL_TYPES (exhaustive)", async () => {
    const { CONTROL_BEHAVIOR } = await loadControls();
    const { CONTROL_TYPES } = await import("@/lib/editor/definitions");
    for (const control of CONTROL_TYPES) {
      expect(CONTROL_BEHAVIOR[control], `missing behavior for ${control}`).toBeDefined();
      expect(typeof CONTROL_BEHAVIOR[control].resolve).toBe("function");
      expect(typeof CONTROL_BEHAVIOR[control].commit).toBe("function");
    }
  });

  it.each([
    ["text", "text"],
    ["textarea", "textarea"],
    ["date", "date"],
    ["time", "time"],
    ["image", "text"],
    ["color", "color"],
    ["toggle", "checkbox"],
    ["select", "select"],
  ] as const)("%s maps to inputType %s", async (control, inputType) => {
    const { CONTROL_BEHAVIOR } = await loadControls();
    expect(CONTROL_BEHAVIOR[control].inputType).toBe(inputType);
  });

  it("select resolve/commit share the generic string semantics", async () => {
    const { CONTROL_BEHAVIOR } = await loadControls();
    const { resolveFieldValue, commitFieldValue } = await loadFieldValues();
    const variant = field({
      path: "theme.fontScript",
      control: "select",
      nullable: true,
      options: [{ label: "Parisienne", value: "Parisienne" }],
    });
    expect(CONTROL_BEHAVIOR.select.resolve(baseConfig, variant)).toBe(
      resolveFieldValue(baseConfig, variant)
    );
    expect(CONTROL_BEHAVIOR.select.commit(variant, "")).toBe(
      commitFieldValue(variant, "")
    );
    expect(CONTROL_BEHAVIOR.select.commit(variant, "Parisienne")).toBe("Parisienne");
  });

  it("toggle resolve returns real booleans (never truthy strings)", async () => {
    const { CONTROL_BEHAVIOR } = await loadControls();
    const enabled = field({ path: "countdown.enabled", control: "toggle" });
    expect(CONTROL_BEHAVIOR.toggle.resolve(baseConfig, enabled)).toBe(true);
    const off: InvitationConfig = {
      ...baseConfig,
      countdown: { ...baseConfig.countdown, enabled: false },
    };
    expect(CONTROL_BEHAVIOR.toggle.resolve(off, enabled)).toBe(false);
    const story = field({ path: "intro.story", control: "toggle" });
    expect(CONTROL_BEHAVIOR.toggle.resolve(baseConfig, story)).toBe(false);
  });

  it("color resolve always yields a valid #rrggbb (displayFallback or neutral)", async () => {
    const { CONTROL_BEHAVIOR } = await loadControls();
    const primaryColor = field({
      path: "theme.primaryColor",
      control: "color",
      displayFallback: "#111827",
    });
    expect(CONTROL_BEHAVIOR.color.resolve(baseConfig, primaryColor)).toBe("#111827");
    const orphan = field({ path: "theme.primaryColor", control: "color" });
    expect(CONTROL_BEHAVIOR.color.resolve(baseConfig, orphan)).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("color commit never nulls a picked value (color inputs emit non-empty)", async () => {
    const { CONTROL_BEHAVIOR } = await loadControls();
    const primaryColor = field({ path: "theme.primaryColor", control: "color", nullable: true });
    expect(CONTROL_BEHAVIOR.color.commit(primaryColor, "#ff0000")).toBe("#ff0000");
  });

  it("toggle commit round-trips through the shared commit (booleans untouched)", async () => {
    const { CONTROL_BEHAVIOR } = await loadControls();
    const enabled = field({ path: "countdown.enabled", control: "toggle", nullable: false });
    expect(CONTROL_BEHAVIOR.toggle.commit(enabled, false)).toBe(false);
  });

  it("string controls share the generic resolve/commit semantics", async () => {
    const { CONTROL_BEHAVIOR } = await loadControls();
    const { resolveFieldValue, commitFieldValue } = await loadFieldValues();
    const protagonists = field({ path: "event.protagonists" });
    expect(CONTROL_BEHAVIOR.text.resolve(baseConfig, protagonists)).toBe(
      resolveFieldValue(baseConfig, protagonists)
    );
    expect(CONTROL_BEHAVIOR.text.commit(protagonists, "")).toBe(
      commitFieldValue(protagonists, "")
    );
  });
});

// ── Definitions ↔ semantics cross-check (the fields the editor will render) ─

describe("definition fields resolve/commit against a real config shape", () => {
  it("every definition field path resolves without throwing on both templates' default configs", async () => {
    const { resolveFieldValue, commitFieldValue } = await loadFieldValues();
    const { defaultConfig: basicDefault } = await import("@/invitations/legacy/templates/basic-event-v1/config");
    const { defaultConfig: editorialDefault } = await import(
      "@/invitations/legacy/templates/editorial-calida-v1/config"
    );
    for (const [defs, config] of [
      [basicEventV1Definitions, basicDefault],
      [editorialCalidaV1Definitions, editorialDefault],
    ] as const) {
      for (const def of defs) {
        if (def.panel.kind !== "fields") continue;
        for (const f of def.panel.fields) {
          expect(() => resolveFieldValue(config, f), `resolve ${f.path}`).not.toThrow();
          expect(() => commitFieldValue(f, ""), `commit ${f.path}`).not.toThrow();
        }
      }
    }
  });
});
