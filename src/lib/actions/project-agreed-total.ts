"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { SetProjectAgreedTotalSchema } from "@/lib/validation/project-agreed-total";

type Result<T> = { success: true; data: T } | { success: false; error: string; code: string };

export type ProjectAgreedTotal = { total: number | null; currency: "COP" };

export async function getProjectAgreedTotal(projectId: string): Promise<Result<ProjectAgreedTotal>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  if (!z.uuid().safeParse(projectId).success) return { success: false, error: "Proyecto inválido", code: "VALIDATION_ERROR" };

  const { data, error } = await createServiceRoleClient()
    .from("projects")
    .select("orders(total, currency)")
    .eq("id", projectId)
    .maybeSingle();
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };
  const joinedOrder = data?.orders as { total: number | null; currency: string } | { total: number | null; currency: string }[] | null | undefined;
  const order = Array.isArray(joinedOrder) ? joinedOrder[0] : joinedOrder;
  if (!order || order.currency !== "COP") return { success: false, error: "Precio del proyecto no encontrado", code: "NOT_FOUND" };
  return { success: true, data: { total: order.total, currency: "COP" } };
}

export async function setProjectAgreedTotal(input: unknown): Promise<Result<ProjectAgreedTotal & { changed: boolean }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  const parsed = SetProjectAgreedTotalSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message, code: "VALIDATION_ERROR" };

  const { data, error } = await createServiceRoleClient().rpc("set_project_agreed_total", {
    p_project_id: parsed.data.projectId,
    p_total: parsed.data.total,
    p_actor_user_id: gate.data.user_id,
  });
  if (error) return { success: false, error: error.message, code: error.message.includes("not found") ? "NOT_FOUND" : "DB_ERROR" };

  const result = data as { total?: number | null; changed?: boolean } | null;
  if (!result || !("total" in result)) return { success: false, error: "La actualización no devolvió un precio", code: "DB_ERROR" };
  revalidatePath(`/admin/projects/${parsed.data.projectId}`);
  revalidatePath("/admin/projects");
  return { success: true, data: { total: result.total ?? null, currency: "COP", changed: Boolean(result.changed) } };
}
