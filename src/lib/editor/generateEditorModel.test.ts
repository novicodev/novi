import { describe, expect, it } from "vitest";
import { basicEventV1Definitions } from "@/invitations/legacy/templates/basic-event-v1/definitions";
import { editorialCalidaV1Definitions } from "@/invitations/legacy/templates/editorial-calida-v1/definitions";
import type { ComponentDefinition } from "@/lib/editor/definitions";

/**
 * Generated editor model (spec: schema-driven-editor — Definition-Driven Tabs
 * and Controls). buildEditorModel groups ComponentDefinitions by tab.id in
 * first-appearance order so tab order/labels derive from data. Every panel
 * stays a fields list or a declared bespoke slot; the musicUrl dead surface
 * is re-pinned at the generated-model layer the editor actually consumes.
 */

type AnyPanel =
  | {
      kind: "fields";
      sectionId: string;
      label: string;
      fields: readonly { path: string; label: string }[];
    }
  | { kind: "bespoke"; sectionId: string; label: string; bespokeId: string };

type AnyTab = { id: string; label: string; panels: AnyPanel[] };

async function modelOf(defs: readonly ComponentDefinition[]): Promise<AnyTab[]> {
  const { buildEditorModel } = await import("./generateEditorModel");
  return buildEditorModel(defs) as unknown as AnyTab[];
}

// ── basic-event-v1: the e2e-visible tab contract ──────────────────────────

describe("buildEditorModel basic-event-v1", () => {
  it("generates exactly 5 tabs in first-appearance order with exact Spanish labels", async () => {
    const tabs = await modelOf(basicEventV1Definitions);
    expect(tabs.map((t) => ({ id: t.id, label: t.label }))).toEqual([
      { id: "informacion", label: "Información" },
      { id: "hero", label: "Hero" },
      { id: "gallery", label: "Galería" },
      { id: "rsvp", label: "RSVP" },
      { id: "theme", label: "Tema" },
    ]);
  });

  it("groups the three Información panels in definition order", async () => {
    const tabs = await modelOf(basicEventV1Definitions);
    expect(tabs[0].panels.map((p) => p.sectionId)).toEqual([
      "eventInfo",
      "countdown",
      "location",
    ]);
    expect(tabs[0].panels.map((p) => p.label)).toEqual([
      "Información del evento",
      "Countdown",
      "Ubicación / Mapa",
    ]);
  });

  it("gallery is a bespoke slot carrying bespokeId gallery", async () => {
    const tabs = await modelOf(basicEventV1Definitions);
    const galleryTab = tabs.find((t) => t.id === "gallery");
    expect(galleryTab?.panels).toHaveLength(1);
    expect(galleryTab?.panels[0]).toEqual({
      kind: "bespoke",
      sectionId: "gallery",
      label: "Galería",
      bespokeId: "gallery",
    });
  });

  it("field panels preserve definition field order", async () => {
    const tabs = await modelOf(basicEventV1Definitions);
    const heroPanel = tabs.find((t) => t.id === "hero")?.panels[0];
    expect(heroPanel?.kind).toBe("fields");
    if (heroPanel?.kind === "fields") {
      expect(heroPanel.fields.map((f) => f.path)).toEqual([
        "hero.title",
        "hero.subtitle",
        "hero.image",
      ]);
    }
  });
});

// ── editorial-calida-v1: the previously hidden surface becomes tabs ───────

describe("buildEditorModel editorial-calida-v1", () => {
  it("generates 8 tabs including intro, photoShare and music in first-appearance order", async () => {
    const tabs = await modelOf(editorialCalidaV1Definitions);
    expect(tabs.map((t) => t.id)).toEqual([
      "hero",
      "intro",
      "reserve",
      "location",
      "rsvp",
      "photoShare",
      "music",
      "theme",
    ]);
  });

  it("the music tab exposes the root-scalar musicUrl field", async () => {
    const tabs = await modelOf(editorialCalidaV1Definitions);
    const musicTab = tabs.find((t) => t.id === "music");
    const musicPanel = musicTab?.panels[0];
    expect(musicPanel?.kind).toBe("fields");
    if (musicPanel?.kind === "fields") {
      expect(musicPanel.fields.map((f) => f.path)).toEqual(["musicUrl"]);
    }
  });

  it("intro and photoShare tabs expose the hidden surface fields", async () => {
    const tabs = await modelOf(editorialCalidaV1Definitions);
    const introTab = tabs.find((t) => t.id === "intro");
    const photoTab = tabs.find((t) => t.id === "photoShare");
    const introPanel = introTab?.panels[0];
    const photoPanel = photoTab?.panels[0];
    expect(introPanel?.kind).toBe("fields");
    expect(photoPanel?.kind).toBe("fields");
    if (introPanel?.kind === "fields") {
      expect(introPanel.fields.map((f) => f.path)).toEqual([
        "intro.story",
        "intro.guestLabel",
        "event.description",
      ]);
    }
    if (photoPanel?.kind === "fields") {
      expect(photoPanel.fields.map((f) => f.path)).toEqual([
        "photoShare.url",
        "photoShare.pending",
      ]);
    }
  });
});

// ── No dead controls in the generated surface ─────────────────────────────

describe("generated model exposes no dead controls", () => {
  it("musicUrl control is generated only for the consuming template (editorial yes, basic no)", async () => {
    const pathsOf = async (defs: readonly ComponentDefinition[]) => {
      const tabs = await modelOf(defs);
      return tabs.flatMap((t) =>
        t.panels.flatMap((p) => (p.kind === "fields" ? p.fields.map((f) => f.path) : []))
      );
    };
    const basicPaths = await pathsOf(basicEventV1Definitions);
    const editorialPaths = await pathsOf(editorialCalidaV1Definitions);
    expect(basicPaths.some((p) => p.startsWith("musicUrl"))).toBe(false);
    expect(editorialPaths).toContain("musicUrl");
  });
});

// ── Synthetic triangulation (the grouping logic, not the data) ────────────

describe("buildEditorModel grouping (synthetic)", () => {
  const tab = (id: string, label = id) => ({ id, label });

  it("interleaved tab ids group by first appearance, not block order", async () => {
    const defs: ComponentDefinition[] = [
      {
        sectionId: "a1",
        label: "A1",
        tab: tab("alpha", "Alpha"),
        panel: { kind: "bespoke", bespokeId: "b1" },
      },
      {
        sectionId: "b1",
        label: "B1",
        tab: tab("beta", "Beta"),
        panel: { kind: "fields", fields: [] },
      },
      {
        sectionId: "a2",
        label: "A2",
        tab: tab("alpha", "Alpha"),
        panel: { kind: "fields", fields: [] },
      },
    ];
    const tabs = await modelOf(defs);
    expect(tabs.map((t) => t.id)).toEqual(["alpha", "beta"]);
    expect(tabs[0].panels.map((p) => p.sectionId)).toEqual(["a1", "a2"]);
    expect(tabs[0].label).toBe("Alpha");
  });

  it("empty definitions produce zero tabs", async () => {
    expect(await modelOf([])).toEqual([]);
  });
});
