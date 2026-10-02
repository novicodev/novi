"use server";

import { CreateClientProjectSchema } from "@/lib/validation/project";
import { parseCreateClientProjectFormData } from "@/lib/validation/client-project-parse";

// ── Action ─────────────────────────────────────────────────────────────────

export type CreateClientProjectResult =
  | { success: true; data: { projectId: string; slug: string } }
  | { success: false; error: string; code: string };

export async function createClientProject(formData: FormData): Promise<CreateClientProjectResult> {
  const parsedFD = parseCreateClientProjectFormData(formData);
  if (parsedFD.error) {
    return { success: false, error: parsedFD.error, code: parsedFD.code ?? "VALIDATION_ERROR" };
  }

  const honeypot = parsedFD.honeypot ?? "";
  if (honeypot && honeypot.trim().length > 0) {
    return { success: false, error: "Solicitud rechazada.", code: "ABUSE_REJECTED" };
  }

  const payload = {
    customer: parsedFD.customer,
    packageId: parsedFD.packageId,
    projectMode: "shared-runtime" as const,
    answers: parsedFD.answers,
    brief: parsedFD.brief,
    idempotencyKey: parsedFD.idempotencyKey,
    honeypot,
  };

  const schemaParsed = CreateClientProjectSchema.safeParse(payload);
  if (!schemaParsed.success) {
    return { success: false, error: schemaParsed.error.issues[0].message, code: "VALIDATION_ERROR" };
  }

  return { success: false, error: "Selecciona un diseño y envía tu solicitud para revisión administrativa.", code: "LEGACY_FLOW_RETIRED" };
}
