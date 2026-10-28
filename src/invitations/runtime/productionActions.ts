"use server";

import { z } from "zod";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/events";
import { isProductionSchemaMissing, PRODUCTION_UNAVAILABLE } from "./productionSchema";
import { PrivateProductionSettingsSchema, resolveProductionRecipe, type PrivateProductionSettings, type ProductionRecipe } from "./productionSettings";

export async function getProjectProductionSettings(projectId: string): Promise<ActionResult<ProductionRecipe | { status: "legacy" }>> {
  if (!z.uuid().safeParse(projectId).success) return { success: false, error: "Proyecto inválido.", code: "VALIDATION_ERROR" };
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Necesitas una sesión de administrador para continuar.", code: "UNAUTHORIZED" };
  const { data, error } = await supabase.from("projects").select("catalog_design_id, production_settings, project_mode").eq("id", projectId).maybeSingle();
  if (isProductionSchemaMissing(error)) return { success: false, error: PRODUCTION_UNAVAILABLE, code: "CONFIGURATION_ERROR" };
  if (error) return { success: false, error: "No pudimos leer los ajustes de producción. Recarga el proyecto.", code: "DB_ERROR" };
  if (!data) return { success: false, error: "Proyecto no encontrado.", code: "NOT_FOUND" };
  return { success: true, data: data.project_mode === "shared-runtime" ? resolveProductionRecipe(data.catalog_design_id, data.production_settings) : { status: "legacy" } };
}

export async function saveProjectProductionSettings(projectId: string, expectedRevision: number, input: unknown): Promise<ActionResult<PrivateProductionSettings>> {
  const parsed = PrivateProductionSettingsSchema.safeParse(input);
  if (!z.uuid().safeParse(projectId).success || !z.number().int().nonnegative().safeParse(expectedRevision).success
    || !parsed.success || parsed.data.revision !== expectedRevision + 1) {
    return { success: false, error: "Ajustes o revisión inválidos. Selecciona una cuenta regresiva compatible con la versión del diseño.", code: "VALIDATION_ERROR" };
  }
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Necesitas una sesión de administrador para continuar.", code: "UNAUTHORIZED" };
  const { data: user, error: authError } = await supabase.auth.getUser();
  if (authError || !user.user) return { success: false, error: "Necesitas una sesión de administrador para continuar.", code: "UNAUTHORIZED" };
  const { data, error } = await createServiceRoleClient().rpc("save_project_production_settings", {
    p_project_id: projectId, p_actor_user_id: user.user.id, p_expected_revision: expectedRevision, p_settings: parsed.data,
  });
  if (isProductionSchemaMissing(error)) return { success: false, error: PRODUCTION_UNAVAILABLE, code: "CONFIGURATION_ERROR" };
  if (error?.message.includes("Invalid production settings")) return { success: false, error: "La base no admite estos ajustes. Recarga el proyecto; si persiste, el equipo debe verificar la compatibilidad de la release y su migración de Countdown.", code: "CONFIGURATION_ERROR" };
  if (error?.message.includes("Release owns visual presets")) return { success: false, error: "El diseño define su paleta y tipografía. Recarga los ajustes antes de guardar.", code: "VALIDATION_ERROR" };
  if (error?.message.includes("Confirmed variant incompatible")) return { success: false, error: "La variante confirmada en el pedido no coincide con la release de producción. El diseño no se cambió.", code: "VALIDATION_ERROR" };
  if (error?.message.includes("Confirmed scope")) return { success: false, error: "Confirma el alcance y el pago del pedido antes de guardar los ajustes.", code: "ACTIVATION_REQUIRED" };
  if (error?.message.includes("Unauthorized hero asset")) return { success: false, error: "La fotografía ya no está autorizada para este proyecto. Selecciona otra o utiliza el arte del diseño.", code: "VALIDATION_ERROR" };
  if (error?.message.includes("Admin required")) return { success: false, error: "Necesitas una sesión de administrador vigente para guardar los ajustes.", code: "UNAUTHORIZED" };
  if (error?.message.includes("Design pending adaptation")) return { success: false, error: "El diseño del pedido no tiene una versión compatible para producirlo.", code: "VALIDATION_ERROR" };
  if (error?.message.includes("Production revision conflict")) return { success: false, error: "Los ajustes cambiaron. Recarga el proyecto y revisa los ajustes antes de guardar de nuevo.", code: "CONFLICT" };
  if (error) return { success: false, error: "No pudimos guardar los ajustes. Intenta de nuevo o recarga el proyecto.", code: "DB_ERROR" };
  const result = PrivateProductionSettingsSchema.safeParse(data);
  if (!result.success) return { success: false, error: "Respuesta de producción inválida.", code: "DB_ERROR" };
  return { success: true, data: result.data };
}
