import { requireAdminGate } from "@/lib/auth/admin-gate";
import { readOrderCommercialAccess, readOrderEvent, readOrderProject } from "@/lib/orders/orderReads";
import { buildProjectEventCorrectionProps, type ProjectEventCorrectionProps } from "./projectEventCorrectionProps";

export type ProjectEventCorrectionLoad =
  | { success: true; data: ProjectEventCorrectionProps }
  | { success: false; error: string };

/**
 * The correction form of /admin/events/[id]/edit for the Datos y fotos tab
 * (#375), built from the rows the order page already read.
 */
export async function loadProjectEventCorrection(projectId: string): Promise<ProjectEventCorrectionLoad> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: "Autorización requerida" };
  const [{ data: event }, { data: project }] = await Promise.all([readOrderEvent(projectId, false), readOrderProject(projectId)]);
  if (!event || !project) return { success: false, error: "No pudimos leer las respuestas del evento" };
  try {
    const commercial = await readOrderCommercialAccess(projectId);
    return { success: true, data: buildProjectEventCorrectionProps({ ...event, projects: { templates: project.templates } }, commercial) };
  } catch {
    return { success: false, error: "No pudimos verificar el alcance del pedido" };
  }
}
