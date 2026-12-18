import { getAuthorizedClient } from "@/lib/auth/authorization";
import { loadProjectCommercialAccess } from "@/lib/commercial/project-access";
import { createServiceRoleClient } from "@/lib/supabase/server";
import {
  buildProjectEventCorrectionProps,
  PROJECT_EVENT_CORRECTION_SELECT,
  type ProjectEventCorrectionProps,
  type ProjectEventCorrectionRow,
} from "./projectEventCorrectionProps";

export type ProjectEventCorrectionLoad =
  | { success: true; data: ProjectEventCorrectionProps | null }
  | { success: false; error: string };

/**
 * Same reads as /admin/events/[id]/edit for a project event, for the Datos y
 * fotos tab (#375). Returns null for an event without project (legacy editor).
 */
export async function loadProjectEventCorrection(eventId: string): Promise<ProjectEventCorrectionLoad> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Autorización requerida" };
  const { data: event, error } = await supabase
    .from("events")
    .select(PROJECT_EVENT_CORRECTION_SELECT)
    .eq("id", eventId)
    .maybeSingle();
  if (error || !event) return { success: false, error: "No pudimos leer las respuestas del evento" };
  const row = event as ProjectEventCorrectionRow & { project_id: string | null };
  if (!row.project_id) return { success: true, data: null };
  try {
    const commercial = await loadProjectCommercialAccess(createServiceRoleClient(), row.project_id);
    return { success: true, data: buildProjectEventCorrectionProps(row, commercial) };
  } catch {
    return { success: false, error: "No pudimos verificar el alcance del pedido" };
  }
}
