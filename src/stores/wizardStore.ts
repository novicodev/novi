"use client";

import { create } from "zustand";
import type { AnswersTree, EventType, RouteResult } from "@/lib/onboarding/types";
import { clearAbandonedAnswers, sanitizeReachableAnswers } from "@/lib/onboarding/graph";
import { restoreDraft, type DraftSnapshot, type StagedAssetMeta } from "@/lib/onboarding/wizard";

/**
 * Public wizard draft store (WU-2, task 2.2 — pattern: editorStore).
 *
 * Holds the EPHEMERAL draft only: event type, customer contact, package /
 * template selection and the per-section answers tree. Wizard state ≠
 * persisted truth (ADR-0008): the store is a thin composition over the
 * declarative registry; the persisted truth is `events.form_answers`, created
 * ONLY at final submit via `createProjectDraft` v2.
 *
 * Back-nav contract: `setSectionAnswers` MERGES into `answers` — navigating
 * back and forward again never loses data (public R3). The section screens
 * commit ONLY visible answers (`pickVisibleAnswers` over the superseded +
 * capability-filtered definition), so a field hidden by definition or
 * capabilities never enters the tree (public R4).
 */

export type WizardCustomer = {
  name: string;
  email: string;
  phone: string;
};

type WizardState = {
  /** Selected event type — drives `getEventFormDefinition` (D2 type screen). */
  eventType: EventType | null;
  /** Fixed commercial contact block (collected early in "Tu evento", D2). */
  customer: WizardCustomer;
  /** Selected package — its capabilities filter the visible fields (D3/D4). */
  packageId: string | null;
  /** Selected template — junction-limited by `package_templates` (D3). */
  templateId: string | null;
  /** Answers tree: field id → answer, merged across sections (back-nav safe). */
  answers: AnswersTree;
  route: RouteResult | null;
  visitedNodeIds: string[];
  discardedFieldIds: string[];
  /** Brief de diseño draft — V2 content (PR2 linear-append). */
  briefAnswers: Record<string, unknown>;
  briefDefinitionId: string | null;
  briefDefinitionVersion: number | null;
  /** Staged client assets — in-memory only, metadata + objectUrl for previews. */
  stagedAssets: StagedAssetMeta[];
};

type WizardActions = {
  setEventType: (eventType: EventType) => void;
  setCustomer: (customer: Partial<WizardCustomer>) => void;
  /** A package change clears the template — junction membership differs (D3). */
  setPackage: (packageId: string | null) => void;
  setTemplate: (templateId: string | null) => void;
  /** Merge one section's visible answers into the tree (never replaces). */
  setSectionAnswers: (values: AnswersTree) => void;
  setBriefAnswers: (values: Record<string, unknown>) => void;
  addStagedAssets: (assets: StagedAssetMeta[]) => void;
  removeStagedAsset: (id: string) => void;
  setRoute: (route: RouteResult) => void;
  restore: (draft: (DraftSnapshot & { activePath?: unknown }) | string) => void;
  checkpoint: (definitionId: string, version: number) => void;
  reset: () => void;
};

export type WizardStore = WizardState & WizardActions;

const INITIAL_CUSTOMER: WizardCustomer = { name: "", email: "", phone: "" };
let checkpointTimer: number | undefined;

export const useWizardStore = create<WizardStore>((set) => ({
  eventType: null,
  customer: INITIAL_CUSTOMER,
  packageId: null,
  templateId: null,
  answers: {},
  route: null,
  visitedNodeIds: [],
  discardedFieldIds: [],
  briefAnswers: {},
  briefDefinitionId: "brief-v2",
  briefDefinitionVersion: 2,
  stagedAssets: [],

  setEventType: (eventType) => set({ eventType }),

  setCustomer: (customer) =>
    set((state) => ({ customer: { ...state.customer, ...customer } })),

  setPackage: (packageId) => set({ packageId, templateId: null }),

  setTemplate: (templateId) => set({ templateId }),

  setSectionAnswers: (values) =>
    set((state) => ({ answers: { ...state.answers, ...values } })),

  setBriefAnswers: (values) =>
    set((state) => ({ briefAnswers: { ...state.briefAnswers, ...values } })),

  addStagedAssets: (assets) =>
    set((state) => ({ stagedAssets: [...state.stagedAssets, ...assets] })),

  removeStagedAsset: (id) =>
    set((state) => {
      const leaving = state.stagedAssets.find((a) => a.id === id);
      if (leaving?.objectUrl) {
        try {
          URL.revokeObjectURL(leaving.objectUrl);
        } catch {
          /* best-effort */
        }
      }
      return { stagedAssets: state.stagedAssets.filter((a) => a.id !== id) };
    }),

  setRoute: (route) => set((state) => {
    const discardedFieldIds = clearAbandonedAnswers(state.answers, route.reachableFieldIds);
    return {
      route,
      answers: sanitizeReachableAnswers(state.answers, route.reachableFieldIds),
      visitedNodeIds: state.visitedNodeIds.includes(route.current) ? state.visitedNodeIds : [...state.visitedNodeIds, route.current],
      discardedFieldIds,
    };
  }),

  restore: (draft) => set(() => {
    const parsed = typeof draft === "string" ? restoreDraft(draft) : draft;
    if (!parsed) return {};
    // Staged binaries are never persisted truth — revoke-before-restore guard
    // and drop any blob: objectUrls that slipped into serialized snapshots.
    const incomingStagedRaw = (parsed as DraftSnapshot).stagedAssets ?? [];
    const safeStaged = incomingStagedRaw.filter((a) => {
      if (!a || typeof a.objectUrl !== "string") return true;
      return !a.objectUrl.startsWith("blob:");
    });
    return {
      eventType: parsed.eventType,
      customer: parsed.customer,
      packageId: parsed.packageId,
      templateId: parsed.templateId,
      answers: parsed.answers,
      route: null,
      visitedNodeIds: parsed.visitedNodeIds ?? [],
      discardedFieldIds: [],
      briefAnswers: (parsed as DraftSnapshot).briefAnswers ?? {},
      briefDefinitionId: (parsed as DraftSnapshot).briefDefinitionId ?? "brief-v2",
      briefDefinitionVersion: (parsed as DraftSnapshot).briefDefinitionVersion ?? 2,
      stagedAssets: safeStaged as StagedAssetMeta[],
    };
  }),

  checkpoint: (definitionId, version) => {
    if (typeof window === "undefined") return;
    const state = useWizardStore.getState();
    // Staged binaries are in-memory only — never serialize objectUrl/blob truth
    const snapshot = JSON.stringify({
      eventType: state.eventType, customer: state.customer, packageId: state.packageId,
      templateId: state.templateId, answers: state.answers, definitionId,
      definitionVersion: version, visitedNodeIds: state.visitedNodeIds,
      briefAnswers: state.briefAnswers,
      briefDefinitionId: state.briefDefinitionId,
      briefDefinitionVersion: state.briefDefinitionVersion,
    });
    if (checkpointTimer) window.clearTimeout(checkpointTimer);
    checkpointTimer = window.setTimeout(() => {
      try { window.localStorage.setItem(`novi:onboarding:${definitionId}:v${version}`, snapshot); } catch { /* draft persistence is best effort */ }
    }, 150);
  },

  reset: () =>
    set((state) => {
      for (const asset of state.stagedAssets) {
        if (asset.objectUrl) {
          try {
            URL.revokeObjectURL(asset.objectUrl);
          } catch {
            /* best-effort */
          }
        }
      }
      return {
        eventType: null,
        customer: INITIAL_CUSTOMER,
        packageId: null,
        templateId: null,
        answers: {},
        route: null,
        visitedNodeIds: [],
        discardedFieldIds: [],
        briefAnswers: {},
        briefDefinitionId: "brief-v2",
        briefDefinitionVersion: 2,
        stagedAssets: [],
      };
    }),
}));
