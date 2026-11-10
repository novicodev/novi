"use server";

import { requireAdminGate } from "@/lib/auth/admin-gate";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { loadProjectCommercialAccess } from "@/lib/commercial/project-access";
import { summarizeAnswers, type AnswerSummarySection } from "@/lib/onboarding/answer-summary";
import type { AnswersTree } from "@/lib/onboarding/types";
import type { ActionResult } from "./events";

export async function getProjectClientInformation(projectId: string): Promise<ActionResult<AnswerSummarySection[] | null>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  try {
    const client = createServiceRoleClient();
    const { data, error } = await client.from("events").select("type, form_answers").eq("project_id", projectId).maybeSingle();
    if (error) throw error;
    if (!data) return { success: true, data: null };
    const access = await loadProjectCommercialAccess(client, projectId);
    return { success: true, data: summarizeAnswers(data.type ?? "otro", (data.form_answers ?? {}) as AnswersTree, access.onboardingCapabilities, access.catalogDesignId) };
  } catch {
    return { success: false, error: "No pudimos consultar la información del cliente.", code: "READ_ERROR" };
  }
}
