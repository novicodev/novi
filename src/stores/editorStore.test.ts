import { beforeEach, describe, expect, it } from "vitest";
import { useEditorStore } from "@/stores/editorStore";
import type { InvitationConfig } from "@/lib/validation/invitation";

/**
 * editorStore root-scalar write path (spec: schema-driven-editor — "Field Value
 * Semantics"; task 2.7/2.10). Node-env, no DOM: Zustand actions are plain
 * functions, so getState/setState drive initialize → updateRootValue → derived
 * recompute (isDirty / hasPublishableChanges) without rendering a component.
 *
 * updateRootValue is the store's ONLY root-scalar mutation: sections keep going
 * through updateSection (shallow-merge). musicUrl is the sole RootScalarPath a
 * consuming template (editorial's `music` section) exposes today.
 */

const PUBLISHABLE: InvitationConfig = {
  event: {
    name: "Valentina XV",
    slug: "valentina-xv",
    type: "event",
    date: "2026-12-31",
    time: "18:00",
    location: null,
    description: null,
    protagonists: null,
  },
  hero: { title: "¡Estás invitado!", subtitle: null, image: null },
  countdown: { enabled: true, targetDate: null, title: null },
  gallery: [],
  location: { name: null, address: null, mapsUrl: null, description: null },
  rsvp: { enabled: true, text: null, whatsappNumber: null },
  theme: { primaryColor: null, secondaryColor: null, fontFamily: null },
  config_version: 1,
};

function withMusicUrl(config: InvitationConfig, musicUrl: string | null): InvitationConfig {
  return { ...config, musicUrl };
}

const EVENT_META = { id: "evt_1", slug: "valentina-xv", template: "editorial-calida-v1" } as const;

beforeEach(() => {
  // Reset the singleton to its pristine state between tests.
  useEditorStore.setState({
    event: null,
    config: null,
    originalConfig: null,
    isDirty: false,
    isSaving: false,
    hasPublishableChanges: false,
  });
});

describe("updateRootValue", () => {
  it("writes a root scalar (musicUrl) and marks the config dirty", () => {
    useEditorStore.getState().initialize(EVENT_META, PUBLISHABLE);
    useEditorStore
      .getState()
      .updateRootValue("musicUrl", "https://cdn.example.com/track.mp3");
    const { config, isDirty } = useEditorStore.getState();
    expect(config?.musicUrl).toBe("https://cdn.example.com/track.mp3");
    expect(isDirty).toBe(true);
  });

  it("clears a nullable root scalar back to null", () => {
    const initial = withMusicUrl(PUBLISHABLE, "https://cdn.example.com/track.mp3");
    useEditorStore.getState().initialize(EVENT_META, initial);
    useEditorStore.getState().updateRootValue("musicUrl", null);
    const { config, isDirty } = useEditorStore.getState();
    expect(config?.musicUrl).toBeNull();
    expect(isDirty).toBe(true);
  });

  it("recomputes derived: a no-op root write (same value) does not dirty the config", () => {
    const initial = withMusicUrl(PUBLISHABLE, null);
    useEditorStore.getState().initialize(EVENT_META, initial);
    useEditorStore.getState().updateRootValue("musicUrl", null);
    const { config, isDirty } = useEditorStore.getState();
    expect(config?.musicUrl).toBeNull();
    // computeDerived ran against the NEW config vs original — JSON-deep-equal
    // ⇒ isDirty false. A naive unconditional set(true) would fail here.
    expect(isDirty).toBe(false);
  });

  it("keeps hasPublishableChanges true after a root write on a publishable config", () => {
    const initial = withMusicUrl(PUBLISHABLE, null);
    useEditorStore.getState().initialize(EVENT_META, initial);
    useEditorStore
      .getState()
      .updateRootValue("musicUrl", "https://cdn.example.com/track.mp3");
    expect(useEditorStore.getState().hasPublishableChanges).toBe(true);
  });

  it("recomputes hasPublishableChanges from the live config (stays false when title missing)", () => {
    const unpublishable: InvitationConfig = {
      ...PUBLISHABLE,
      hero: { ...PUBLISHABLE.hero, title: "" },
    };
    useEditorStore.getState().initialize(EVENT_META, unpublishable);
    expect(useEditorStore.getState().hasPublishableChanges).toBe(false);
    useEditorStore
      .getState()
      .updateRootValue("musicUrl", "https://cdn.example.com/track.mp3");
    expect(useEditorStore.getState().hasPublishableChanges).toBe(false);
  });

  it("leaves updateSection shallow-merge untouched (section writes still work)", () => {
    useEditorStore.getState().initialize(EVENT_META, PUBLISHABLE);
    useEditorStore.getState().updateSection("hero", { title: "Nuevo título" });
    const { config, isDirty } = useEditorStore.getState();
    expect(config?.hero.title).toBe("Nuevo título");
    // Sibling untouched — updateSection merges, does not replace the section.
    expect(config?.hero.image).toBeNull();
    expect(isDirty).toBe(true);
  });

  it("is a no-op when the store has no config yet (defensive guard)", () => {
    // Store is in pristine state (config null) from beforeEach.
    expect(() =>
      useEditorStore.getState().updateRootValue("musicUrl", "https://cdn.example.com/track.mp3")
    ).not.toThrow();
    expect(useEditorStore.getState().config).toBeNull();
  });
});