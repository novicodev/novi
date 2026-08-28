"use client";

import { create } from "zustand";
import { shallow } from "zustand/shallow";
import { useShallow } from "zustand/react/shallow";
import type { InvitationConfig } from "@/lib/validation/invitation";
import { publishableSchema } from "@/lib/validation/invitation";

// ── Event identity carried alongside config ───────────────────────────────

export type EditorEventMeta = {
  id: string;
  slug: string;
  template: string;
};

// ── Store shape ──────────────────────────────────────────────────────────

type EditorState = {
  /** Event identity (id/slug/template) — never edited via updateSection */
  event: EditorEventMeta | null;
  /** Working config — mutated by updateSection / setConfig */
  config: InvitationConfig | null;
  /** Snapshot taken at load / after successful save — for isDirty diff */
  originalConfig: InvitationConfig | null;
  /** True when config differs from originalConfig (deep JSON compare) */
  isDirty: boolean;
  /** True while save Server Action is in flight */
  isSaving: boolean;
  /** True when config satisfies publishableSchema (event.date + hero.title) */
  hasPublishableChanges: boolean;
};

type EditorActions = {
  /** Hydrate store from Server loader — call once on mount / after fetch */
  initialize: (event: EditorEventMeta, config: InvitationConfig) => void;
  /** Replace entire config (e.g. reset to default) — recomputes derived */
  setConfig: (config: InvitationConfig) => void;
  /** Shallow-merge a single top-level section and recompute isDirty/hasPublishable */
  updateSection: <K extends keyof InvitationConfig>(
    section: K,
    partial: Partial<InvitationConfig[K]>
  ) => void;
  /** Set a root scalar directly (musicUrl) and recompute isDirty/hasPublishable */
  updateRootValue: (key: keyof InvitationConfig, value: string | boolean | null) => void;
  /** Replace gallery array explicitly (array section has no shallow merge) */
  setGallery: (gallery: string[]) => void;
  /** Reset working config back to originalConfig */
  reset: () => void;
  setSaving: (saving: boolean) => void;
  /** Mark current config as saved — copies config → originalConfig, clears isDirty */
  markSaved: () => void;
};

export type EditorStore = EditorState & EditorActions;

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function computeDerived(
  config: InvitationConfig | null,
  original: InvitationConfig | null
): Pick<EditorState, "isDirty" | "hasPublishableChanges"> {
  if (!config) return { isDirty: false, hasPublishableChanges: false };
  const isDirty = original ? !deepEqual(config, original) : false;
  const hasPublishableChanges = publishableSchema.safeParse(config).success;
  return { isDirty, hasPublishableChanges };
}

export const useEditorStore = create<EditorStore>((set, get) => ({
  event: null,
  config: null,
  originalConfig: null,
  isDirty: false,
  isSaving: false,
  hasPublishableChanges: false,

  initialize: (event, config) => {
    const derived = computeDerived(config, config);
    // hasPublishableChanges from new config; isDirty false (original === config)
    set({
      event,
      config,
      originalConfig: structuredClone(config),
      isDirty: false,
      hasPublishableChanges: derived.hasPublishableChanges,
    });
  },

  setConfig: (config) => {
    const { originalConfig } = get();
    const derived = computeDerived(config, originalConfig);
    set({ config, ...derived });
  },

  updateSection: (section, partial) =>
    set((state) => {
      if (!state.config) return state;
      const currentSection = state.config[section];
      // Arrays (gallery) are replaced wholesale; objects are shallow-merged
      const nextSection = Array.isArray(currentSection)
        ? (partial as unknown as typeof currentSection)
        : { ...(currentSection as object), ...(partial as object) };

      const nextConfig = {
        ...state.config,
        [section]: nextSection,
      } as InvitationConfig;

      const derived = computeDerived(nextConfig, state.originalConfig);
      return { config: nextConfig, ...derived };
    }),

  // Root scalars (musicUrl — the one RootScalarPath a consuming template
  // exposes) are written directly: updateSection shallow-merges OBJECT
  // sections and would corrupt a string leaf. Same derived recompute path.
  updateRootValue: (key, value) =>
    set((state) => {
      if (!state.config) return state;
      const nextConfig = {
        ...state.config,
        [key]: value,
      } as InvitationConfig;
      const derived = computeDerived(nextConfig, state.originalConfig);
      return { config: nextConfig, ...derived };
    }),

  setGallery: (gallery) =>
    set((state) => {
      if (!state.config) return state;
      const nextConfig: InvitationConfig = { ...state.config, gallery };
      const derived = computeDerived(nextConfig, state.originalConfig);
      return { config: nextConfig, ...derived };
    }),

  reset: () =>
    set((state) => {
      if (!state.originalConfig) return state;
      const restored = structuredClone(state.originalConfig);
      const derived = computeDerived(restored, state.originalConfig);
      return { config: restored, ...derived };
    }),

  setSaving: (isSaving) => set({ isSaving }),

  markSaved: () =>
    set((state) => {
      if (!state.config) return state;
      const snapshot = structuredClone(state.config);
      const derived = computeDerived(snapshot, snapshot);
      return {
        originalConfig: snapshot,
        isDirty: false,
        isSaving: false,
        hasPublishableChanges: derived.hasPublishableChanges,
      };
    }),
}));

// Re-export shallow helpers for consumers that need selectors
export { shallow, useShallow };
