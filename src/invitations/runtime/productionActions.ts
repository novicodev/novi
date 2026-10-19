"use server";

import { z } from "zod";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/events";
import { PrivateProductionSettingsSchema, resolveProductionRecipe, type PrivateProductionSettings, type ProductionRecipe } from "./productionSettings";

export async function getProjectProductionSettings(projectId: string): Promise<ActionResult<ProductionRecipe>> {
  if (!z.uuid().safeParse(projectId).success) return { success: false, error: "Proyecto inválido.", code: "VALIDATION_ERROR" };
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  const { data, error } = await supabase.from("projects").select("catalog_design_id, production_settings, project_mode").eq("id", projectId).maybeSingle();
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };
  if (!data) return { success: false, error: "Proyecto no encontrado.", code: "NOT_FOUND" };
  return { success: true, data: data.project_mode === "shared-runtime" ? resolveProductionRecipe(data.catalog_design_id, data.production_settings) : { status: "pending" } };
}

export async function saveProjectProductionSettings(projectId: string, expectedRevision: number, input: unknown): Promise<ActionResult<PrivateProductionSettings>> {
  const parsed = PrivateProductionSettingsSchema.safeParse(input);
  if (!z.uuid().safeParse(projectId).success || !z.number().int().nonnegative().safeParse(expectedRevision).success
    || !parsed.success || parsed.data.revision !== expectedRevision + 1) {
    return { success: false, error: "Ajustes o revisión inválidos.", code: "VALIDATION_ERROR" };
  }
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  const { data: user, error: authError } = await supabase.auth.getUser();
  if (authError || !user.user) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  const { data, error } = await createServiceRoleClient().rpc("save_project_production_settings", {
    p_project_id: projectId, p_actor_user_id: user.user.id, p_expected_revision: expectedRevision, p_settings: parsed.data,
  });
  if (error?.message.includes("Confirmed variant incompatible")) return { success: false, error: "La variante confirmada en el pedido no está adaptada a Rosa v1. No se cambió la receta.", code: "VALIDATION_ERROR" };
  if (error?.message.includes("Confirmed scope")) return { success: false, error: "Confirma el alcance y el pago del pedido antes de guardar la receta.", code: "ACTIVATION_REQUIRED" };
  if (error) return { success: false, error: "No se guardaron los ajustes. Verifica la revisión vigente, el diseño/variante del pedido, el pago y la autorización de la media.", code: "CONFLICT" };
  const result = PrivateProductionSettingsSchema.safeParse(data);
  if (!result.success) return { success: false, error: "Respuesta de producción inválida.", code: "DB_ERROR" };
  return { success: true, data: result.data };
}
