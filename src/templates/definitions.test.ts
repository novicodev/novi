import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { templateRegistry } from "./registry";
import { InvitationConfigSchema } from "@/lib/validation/invitation";

/**
 * Component-definitions completeness guard (spec: component-definitions).
 *
 * Hermetic node-env suite over the pure-data definition layer: purity
 * (ADR-0002 data-only), control enum, e2e anchor contract, schema coverage in
 * both directions, exemption drift, nullability pins. Exemptions are declared
 * EXPLICITLY below — silent growth fails the suite in either direction.
 */

// ── Structural views (generic over template-specific types) ───────────────

type AnyField = {
  path: string;
  label: string;
  control: string;
  nullable: boolean;
  placeholder?: string;
};

type AnyDef = {
  sectionId: string;
  label: string;
  tab: { id: string; label: string };
  panel:
    | { kind: "fields"; fields: readonly AnyField[] }
    | { kind: "bespoke"; bespokeId: string };
};

const TEMPLATE_IDS = ["basic-event-v1", "editorial-calida-v1", "elegante-v1"] as const;
type DefTemplateId = (typeof TEMPLATE_IDS)[number];

async function loadDefs(id: DefTemplateId): Promise<readonly AnyDef[]> {
  if (id === "basic-event-v1") {
    const m = await import("./basic-event-v1/definitions");
    return m.basicEventV1Definitions;
  }
  if (id === "elegante-v1") {
    const m = await import("./elegante-v1/definitions");
    return m.eleganteV1Definitions;
  }
  const m = await import("./editorial-calida-v1/definitions");
  return m.editorialCalidaV1Definitions;
}

function fieldsOf(defs: readonly AnyDef[]): AnyField[] {
  return defs.flatMap((d) => (d.panel.kind === "fields" ? [...d.panel.fields] : []));
}

function findField(defs: readonly AnyDef[], path: string): AnyField {
  const field = fieldsOf(defs).find((f) => f.path === path);
  if (!field) throw new Error(`no FieldDefinition for "${path}"`);
  return field;
}

/** Tab grouping contract: tab.id order = first appearance across definitions. */
function tabsInFirstAppearanceOrder(defs: readonly AnyDef[]): { id: string; label: string }[] {
  const tabs: { id: string; label: string }[] = [];
  for (const d of defs) {
    if (!tabs.some((t) => t.id === d.tab.id)) tabs.push({ ...d.tab });
  }
  return tabs;
}

// ── Schema introspection helpers (pure — triangulated below) ──────────────

type SchemaNode = {
  def?: { type?: string };
  shape?: Record<string, unknown>;
  unwrap?: () => unknown;
  removeDefault?: () => unknown;
  isNullable?: () => boolean;
};

const WRAPPER_TYPES = new Set(["optional", "nullable", "default", "readonly"]);

/** Unwrap optional/nullable/default/readonly wrappers until a shaped node (object) or null. */
function unwrapToShape(node: SchemaNode): Record<string, unknown> | null {
  let cur: SchemaNode = node;
  for (let guard = 0; guard < 10; guard++) {
    if (cur.shape) return cur.shape;
    const type = cur.def?.type;
    if (!type || !WRAPPER_TYPES.has(type)) return null;
    const next: unknown = cur.unwrap?.() ?? cur.removeDefault?.();
    if (!next) return null;
    cur = next as SchemaNode;
  }
  return null;
}

/** Resolve a "section.key" (or bare root key) path against a Zod object schema; null = dead path. */
function resolveLeaf(root: SchemaNode, path: string): SchemaNode | null {
  let shape = root.shape;
  if (!shape) return null;
  const segments = path.split(".");
  for (const segment of segments.slice(0, -1)) {
    const next = unwrapToShape((shape[segment] as SchemaNode) ?? {});
    if (!next) return null;
    shape = next;
  }
  return (shape[segments[segments.length - 1]] as SchemaNode) ?? null;
}

/** Every schema leaf path: object sections expand to "k.sub"; array/scalar roots yield the bare key. */
function iterSchemaLeaves(root: SchemaNode): string[] {
  const shape = root.shape;
  if (!shape) return [];
  const leaves: string[] = [];
  for (const key of Object.keys(shape)) {
    const inner = unwrapToShape(shape[key] as SchemaNode);
    if (inner) for (const sub of Object.keys(inner)) leaves.push(`${key}.${sub}`);
    else leaves.push(key);
  }
  return leaves;
}

/** Leaf nullability per schema truth: null parses at this leaf. */
function schemaAllowsNull(leaf: SchemaNode): boolean {
  return typeof leaf.isNullable === "function" ? leaf.isNullable() : false;
}

function uncoveredLeafPaths(defs: readonly AnyDef[], exempt: readonly string[]): string[] {
  const defined = new Set(fieldsOf(defs).map((f) => f.path));
  return iterSchemaLeaves(InvitationConfigSchema).filter(
    (leaf) => !defined.has(leaf) && !exempt.includes(leaf)
  );
}

function uncoveredSections(
  renderOrder: readonly string[],
  defs: readonly AnyDef[],
  exempt: readonly string[]
): string[] {
  const defined = new Set(defs.map((d) => d.sectionId));
  return [...renderOrder].filter((s) => !defined.has(s) && !exempt.includes(s));
}

function orphanDefinitionSections(renderOrder: readonly string[], defs: readonly AnyDef[]): string[] {
  const order = new Set(renderOrder);
  return defs
    .filter((d) => d.sectionId !== "theme" && !order.has(d.sectionId))
    .map((d) => d.sectionId);
}

function staleExemptions(leaves: readonly string[], sections: readonly string[]): string[] {
  const stale: string[] = [];
  for (const leaf of leaves) {
    if (resolveLeaf(InvitationConfigSchema, leaf) == null) stale.push(leaf);
  }
  const allSections = new Set<string>(
    TEMPLATE_IDS.flatMap((id) => [...templateRegistry[id].renderOrder])
  );
  for (const section of sections) {
    if (!allSections.has(section)) stale.push(section);
  }
  return stale;
}

// ── EXEMPTIONS — explicit, reason-carrying, drift-guarded ─────────────────
// Every schema leaf / renderOrder section WITHOUT a definition is declared
// here with a reason; the guard fails naming any key that is neither defined
// nor exempted, and stale exemptions (key vanished from schema) fail too.

type LeafExemption = { key: string; reason: string };

/** Retired shared reason — the spec pins that reintroducing it fails as stale. */
const DEFERRED_MUSIC_REASON =
  "deferred — no consuming renderer section; must NOT gain a control in v1";

const SHARED_LEAF_EXEMPTIONS: LeafExemption[] = [
  { key: "gallery", reason: "bespoke panel (Storage upload + reorder) — not expressible as simple fields" },
  { key: "event.slug", reason: "deferred identity leaf — owned by the events row (slug service), not editor config" },
  { key: "event.type", reason: "deferred identity leaf — owned by the events row, not editor config" },
  { key: "config_version", reason: "blob-embedded schema version marker — machine-managed by the migrator, never editor-editable" },
  { key: "rsvp.channel", reason: "derived from package capabilities" },
];

/**
 * Per-template leaf exemptions (spec: component-definitions — dual-layer pin).
 * `musicUrl` is a root scalar consumed ONLY by templates whose renderOrder
 * includes the shared MusicPlayer section (`music`). Editorial DEFINES it
 * (no exemption); basic/elegante exempt it with the per-template reason
 * "not consumed by this template's renderOrder" — the old shared "deferred"
 * reason is retired and fails as stale if reintroduced.
 */
const PER_TEMPLATE_LEAF_EXEMPTIONS: Record<DefTemplateId, LeafExemption[]> = {
  "basic-event-v1": [{ key: "musicUrl", reason: "not consumed by this template's renderOrder" }],
  "elegante-v1": [{ key: "musicUrl", reason: "not consumed by this template's renderOrder" }],
  "editorial-calida-v1": [],
};

/**
 * Editorial-only schema leaves (optional subsystems + theme tokens) the basic
 * renderer never consumes — defining them for basic-event-v1 would be dead
 * controls. editorial-calida-v1 defines every one of them.
 */
const EDITORIAL_ONLY_LEAVES = [
  "intro.story",
  "intro.guestLabel",
  "photoShare.url",
  "photoShare.pending",
  "theme.bgPrimary",
  "theme.bgSurface",
  "theme.textMain",
  "theme.textMuted",
  "theme.brandPrimary",
  "theme.accentGold",
  "theme.accentBurgundy",
  "theme.accentPink",
] as const;

const SHARED_SECTION_EXEMPTIONS: LeafExemption[] = [
  { key: "footer", reason: "empty section — renders no editable fields in either template" },
];

const EXEMPT_LEAF_KEYS: Record<DefTemplateId, string[]> = {
  "basic-event-v1": [
    ...SHARED_LEAF_EXEMPTIONS.map((e) => e.key),
    ...PER_TEMPLATE_LEAF_EXEMPTIONS["basic-event-v1"].map((e) => e.key),
    ...EDITORIAL_ONLY_LEAVES,
  ],
  "editorial-calida-v1": [...SHARED_LEAF_EXEMPTIONS.map((e) => e.key)],
  // elegante-v1 reuses basic's 7 sections → inherits basic's documented set.
  "elegante-v1": [
    ...SHARED_LEAF_EXEMPTIONS.map((e) => e.key),
    ...PER_TEMPLATE_LEAF_EXEMPTIONS["elegante-v1"].map((e) => e.key),
    ...EDITORIAL_ONLY_LEAVES,
  ],
};

const EXEMPT_SECTIONS: Record<DefTemplateId, string[]> = {
  "basic-event-v1": SHARED_SECTION_EXEMPTIONS.map((e) => e.key),
  "editorial-calida-v1": SHARED_SECTION_EXEMPTIONS.map((e) => e.key),
  "elegante-v1": SHARED_SECTION_EXEMPTIONS.map((e) => e.key),
};

// ── 1. Control enum validity ──────────────────────────────────────────────

describe("control enum validity", () => {
  it("exposes a runtime CONTROL_TYPES vocabulary including time", async () => {
    const m = await import("@/lib/editor/definitions");
    expect(m.CONTROL_TYPES).toContain("time");
  });

  it.each(TEMPLATE_IDS)("%s: every field control is in the enum", async (id) => {
    const m = await import("@/lib/editor/definitions");
    for (const field of fieldsOf(await loadDefs(id))) {
      expect(m.CONTROL_TYPES).toContain(field.control);
    }
  });

  it("basic-event-v1 uses the time control for event.time", async () => {
    expect(findField(await loadDefs("basic-event-v1"), "event.time").control).toBe("time");
  });
});

// ── 2. Purity (ADR-0002 data-only) ────────────────────────────────────────

describe("definitions are pure data", () => {
  const sourceOf = (id: DefTemplateId) =>
    join(process.cwd(), `src/templates/${id}/definitions.ts`);

  it.each(TEMPLATE_IDS)("%s: survives a JSON round-trip (no functions/components)", async (id) => {
    const defs = await loadDefs(id);
    expect(defs.length).toBeGreaterThan(0);
    expect(JSON.parse(JSON.stringify(defs))).toEqual(defs);
  });

  it.each(TEMPLATE_IDS)("%s: definitions module has zero value imports (types only)", (id) => {
    const valueImports = readFileSync(sourceOf(id), "utf8").match(/^import (?!type\b)/gm) ?? [];
    expect(valueImports).toEqual([]);
  });

  it.each(TEMPLATE_IDS)("%s: index.ts imports only data siblings", (id) => {
    const source = readFileSync(join(process.cwd(), `src/templates/${id}/index.ts`), "utf8");
    const dataSiblings = [...source.matchAll(/from "([^"]+)"/g)]
      .map((m) => m[1])
      .filter((s) => s.startsWith("./"));
    expect(dataSiblings.length).toBeGreaterThan(0);
    for (const specifier of dataSiblings) {
      expect(specifier).toMatch(/^\.\/(config|theme|definitions)$/);
    }
  });
});

// ── 3. E2E anchor compatibility contract ──────────────────────────────────

describe("e2e anchor compatibility contract", () => {
  it.each(TEMPLATE_IDS)("%s: pins Fecha / Título / Hero / Georgia, serif", async (id) => {
    const defs = await loadDefs(id);
    expect(findField(defs, "event.date").label).toBe("Fecha");
    expect(findField(defs, "hero.title").label).toBe("Título");
    const hero = defs.find((d) => d.sectionId === "hero");
    expect(hero?.label).toBe("Hero");
    expect(hero?.tab.label).toBe("Hero");
    expect(findField(defs, "theme.fontFamily").placeholder).toBe("Georgia, serif");
  });

  it("basic-event-v1 preserves the current tab order: Información/Hero/Galería/RSVP/Tema", async () => {
    expect(tabsInFirstAppearanceOrder(await loadDefs("basic-event-v1"))).toEqual([
      { id: "informacion", label: "Información" },
      { id: "hero", label: "Hero" },
      { id: "gallery", label: "Galería" },
      { id: "rsvp", label: "RSVP" },
      { id: "theme", label: "Tema" },
    ]);
  });
});

// ── 4. Editable-surface coverage (editorial hidden surface) ───────────────

describe("editable-surface coverage", () => {
  it("editorial exposes the hidden surface: intro, photoShare, 8 editorial theme tokens", async () => {
    const paths = fieldsOf(await loadDefs("editorial-calida-v1")).map((f) => f.path);
    for (const path of [
      "intro.story",
      "intro.guestLabel",
      "photoShare.url",
      "photoShare.pending",
      "theme.bgPrimary",
      "theme.bgSurface",
      "theme.textMain",
      "theme.textMuted",
      "theme.brandPrimary",
      "theme.accentGold",
      "theme.accentBurgundy",
      "theme.accentPink",
    ]) {
      expect(paths).toContain(path);
    }
  });

  it("editorial theme definition carries all 14 tokens (11 colors + typography trio)", async () => {
    const theme = (await loadDefs("editorial-calida-v1")).find((d) => d.sectionId === "theme");
    expect(theme?.panel.kind).toBe("fields");
    if (theme?.panel.kind === "fields") expect(theme.panel.fields).toHaveLength(14);
  });

  it.each(TEMPLATE_IDS)("%s: typography trio defined in the theme panel (not exempted)", async (id) => {
    const paths = fieldsOf(await loadDefs(id)).map((f) => f.path);
    for (const path of ["theme.fontSerif", "theme.fontSans", "theme.fontScript"]) {
      expect(paths).toContain(path);
    }
  });

  it("basic-event-v1 gallery is a bespoke panel slot (not simple fields)", async () => {
    const gallery = (await loadDefs("basic-event-v1")).find((d) => d.sectionId === "gallery");
    expect(gallery?.panel).toEqual({ kind: "bespoke", bespokeId: "gallery" });
  });
});

// ── 5. Definition completeness guard (both directions + drift) ────────────

describe("definition completeness guard", () => {
  it.each(TEMPLATE_IDS)("%s: every schema leaf is defined or explicitly exempted", async (id) => {
    expect(uncoveredLeafPaths(await loadDefs(id), EXEMPT_LEAF_KEYS[id])).toEqual([]);
  });

  it.each(TEMPLATE_IDS)("%s: renderOrder sections + theme defined (footer exempted)", async (id) => {
    const defs = await loadDefs(id);
    const renderOrder = [...templateRegistry[id].renderOrder];
    expect(uncoveredSections(renderOrder, defs, EXEMPT_SECTIONS[id])).toEqual([]);
    expect(orphanDefinitionSections(renderOrder, defs)).toEqual([]);
  });

  it("every declared exemption is real (no stale keys naming removed schema/sections)", () => {
    for (const id of TEMPLATE_IDS) {
      expect(staleExemptions(EXEMPT_LEAF_KEYS[id], EXEMPT_SECTIONS[id])).toEqual([]);
    }
  });

  it("the retired 'deferred' musicUrl reason fails as stale if reintroduced", () => {
    const allReasons = [
      ...SHARED_LEAF_EXEMPTIONS,
      ...PER_TEMPLATE_LEAF_EXEMPTIONS["basic-event-v1"],
      ...PER_TEMPLATE_LEAF_EXEMPTIONS["editorial-calida-v1"],
      ...PER_TEMPLATE_LEAF_EXEMPTIONS["elegante-v1"],
      ...SHARED_SECTION_EXEMPTIONS,
    ].map((e) => e.reason);
    expect(allReasons).not.toContain(DEFERRED_MUSIC_REASON);
  });

  // ── Dual-layer musicUrl pin (spec: component-definitions — MusicPlayer pin) ──
  // Layer 1 (iff): the musicUrl field is defined ⇔ renderOrder includes the
  // consuming `music` section. Layer 2 (reasons): non-consuming templates
  // declare the per-template exemption; editorial defines it (no exemption).

  it("musicUrl field present iff the template's renderOrder includes the consuming section", async () => {
    for (const id of TEMPLATE_IDS) {
      const paths = fieldsOf(await loadDefs(id)).map((f) => f.path);
      const consumes = (templateRegistry[id].renderOrder as readonly string[]).includes("music");
      expect(paths.includes("musicUrl"), `${id} musicUrl definition`).toBe(consumes);
    }
  });

  it("musicUrl per-template exemption: non-consumers carry the new reason, editorial exempts nothing", async () => {
    for (const id of TEMPLATE_IDS) {
      const consumes = (templateRegistry[id].renderOrder as readonly string[]).includes("music");
      const exemption = PER_TEMPLATE_LEAF_EXEMPTIONS[id].find((e) => e.key === "musicUrl");
      if (consumes) {
        expect(exemption, `${id} must define musicUrl, not exempt it`).toBeUndefined();
      } else {
        expect(exemption?.reason, `${id} musicUrl exemption reason`).toBe(
          "not consumed by this template's renderOrder"
        );
      }
    }
  });
});

// ── 6. Nullability pins (FieldDefinition.nullable ≡ schema truth) ─────────

describe("nullability pins", () => {
  it.each(TEMPLATE_IDS)("%s: field nullable flag equals the schema leaf isNullable()", async (id) => {
    for (const field of fieldsOf(await loadDefs(id))) {
      const leaf = resolveLeaf(InvitationConfigSchema, field.path);
      expect(leaf, `dead path ${field.path}`).not.toBeNull();
      expect(field.nullable).toBe(schemaAllowsNull(leaf as SchemaNode));
    }
  });
});

// ── 7. Registration economy (data flows through the registry entry) ───────

describe("registration economy", () => {
  it.each(TEMPLATE_IDS)("%s: entry .definitions deep-equals the direct module import", async (id) => {
    expect(templateRegistry[id].definitions).toEqual(await loadDefs(id));
  });
});

// ── 8. Helper triangulation (synthetic inputs — proves the guard bites) ───

describe("completeness helpers (synthetic triangulation)", () => {
  const ORDER = ["hero", "footer"] as const;

  it("uncoveredLeafPaths names a missing schema key", () => {
    const partial = [
      {
        sectionId: "eventInfo",
        label: "x",
        tab: { id: "t", label: "t" },
        panel: { kind: "fields", fields: [{ path: "event.name", label: "x", control: "text", nullable: false }] },
      },
    ] as const;
    const missing = uncoveredLeafPaths(partial, []);
    expect(missing).toContain("event.description");
    expect(missing).toContain("musicUrl");
  });

  it("uncoveredSections names a renderOrder section without a definition", () => {
    const defs: AnyDef[] = [
      { sectionId: "hero", label: "x", tab: { id: "t", label: "t" }, panel: { kind: "bespoke", bespokeId: "b" } },
    ];
    expect(uncoveredSections(ORDER, defs, [])).toEqual(["footer"]);
    expect(uncoveredSections(ORDER, defs, ["footer"])).toEqual([]);
  });

  it("orphanDefinitionSections names definitions pointing outside renderOrder", () => {
    const defs: AnyDef[] = [
      { sectionId: "bogus", label: "x", tab: { id: "t", label: "t" }, panel: { kind: "bespoke", bespokeId: "b" } },
    ];
    expect(orphanDefinitionSections(ORDER, defs)).toEqual(["bogus"]);
  });

  it("staleExemptions names exemptions whose key no longer exists", () => {
    expect(staleExemptions(["countdown.bogus", "event.date"], ["nope", "footer"])).toEqual([
      "countdown.bogus",
      "nope",
    ]);
  });

  it("schemaAllowsNull reflects nullable().optional() vs plain/default leaves", () => {
    expect(schemaAllowsNull(z.string().nullable().optional() as unknown as SchemaNode)).toBe(true);
    expect(schemaAllowsNull(z.string() as unknown as SchemaNode)).toBe(false);
    expect(schemaAllowsNull(z.string().default("") as unknown as SchemaNode)).toBe(false);
  });
});
