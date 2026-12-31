"use server";

import { requireAdminGate } from "@/lib/auth/admin-gate";
import { readOrderCommercialAccess, readOrderEvent } from "@/lib/orders/orderReads";
import { summarizeAnswers, type AnswerSummarySection } from "@/lib/onboarding/answer-summary";
import type { AnswersTree } from "@/lib/onboarding/types";
import type { ActionResult } from "./events";

export async function getProjectClientInformation(projectId: string): Promise<ActionResult<AnswerSummarySection[] | null>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  try {
    const { data, error } = await readOrderEvent(projectId, false);
    if (error) throw error;
    if (!data) return { success: true, data: null };
    const access = await readOrderCommercialAccess(projectId);
    return { success: true, data: summarizeAnswers(data.type ?? "otro", (data.form_answers ?? {}) as AnswersTree, access.onboardingCapabilities, access.catalogDesignId) };
  } catch {
    return { success: false, error: "No pudimos consultar la información del cliente.", code: "READ_ERROR" };
  }
}
