"use client";

import { create } from "zustand";
import type { AnswersTree, EventType } from "@/lib/onboarding/types";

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
};

type WizardActions = {
  setEventType: (eventType: EventType) => void;
  setCustomer: (customer: Partial<WizardCustomer>) => void;
  /** A package change clears the template — junction membership differs (D3). */
  setPackage: (packageId: string | null) => void;
  setTemplate: (templateId: string | null) => void;
  /** Merge one section's visible answers into the tree (never replaces). */
  setSectionAnswers: (values: AnswersTree) => void;
  reset: () => void;
};

export type WizardStore = WizardState & WizardActions;

const INITIAL_CUSTOMER: WizardCustomer = { name: "", email: "", phone: "" };

export const useWizardStore = create<WizardStore>((set) => ({
  eventType: null,
  customer: INITIAL_CUSTOMER,
  packageId: null,
  templateId: null,
  answers: {},

  setEventType: (eventType) => set({ eventType }),

  setCustomer: (customer) =>
    set((state) => ({ customer: { ...state.customer, ...customer } })),

  setPackage: (packageId) => set({ packageId, templateId: null }),

  setTemplate: (templateId) => set({ templateId }),

  setSectionAnswers: (values) =>
    set((state) => ({ answers: { ...state.answers, ...values } })),

  reset: () =>
    set({
      eventType: null,
      customer: INITIAL_CUSTOMER,
      packageId: null,
      templateId: null,
      answers: {},
    }),
}));