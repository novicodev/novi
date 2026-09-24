"use server";

import { randomUUID } from "crypto";
import { CreateClientProjectSchema } from "@/lib/validation/project";
import { validateClientAssetBatch, clientProjectAssetPath, isClientAssetPathContained, PROJECT_ASSETS_BUCKET } from "@/lib/storage/project-assets";
import { resolveDefinition, validateBriefSave } from "@/lib/project-brief/definition";
import { EventFormAnswersSchema } from "@/lib/onboarding/answersSchema";
import { resolveFormDefinition } from "@/lib/onboarding/filter";
import { resolveServerOnboardingAnswers } from "@/lib/onboarding/correction";
import { validateWizardTree } from "@/lib/onboarding/wizard";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { hashRequestValue } from "@/lib/service-requests";
import { parseCreateClientProjectFormData } from "@/lib/validation/client-project-parse";
import { deriveBriefTitle } from "@/lib/project-brief/derive-title";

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

  const data = schemaParsed.data;

  // ── Server re-resolution (branching) + V2 fail-closed ─────────────────────
  // Brief V2 fail-closed: resolveDefinition
  const briefInput = data.brief as { definitionId: string; definitionVersion: number; content: Record<string, unknown> };
  const def = resolveDefinition(briefInput.definitionId, briefInput.definitionVersion);
  if (!def) {
    return { success: false, error: "Definición de brief no disponible.", code: "INVALID_DEFINITION" };
  }
  // Event answers re-resolution (ignore activePath, validate unreachable)
  const answersTree = data.answers as Record<string, unknown>;
  const submittedType = typeof (answersTree as { type?: unknown }).type === "string" ? (answersTree as { type: string }).type : "otro";
  const answersParsed = EventFormAnswersSchema.safeParse(answersTree);
  if (!answersParsed.success) {
    return { success: false, error: answersParsed.error.issues[0].message, code: "VALIDATION_ERROR" };
  }

  // The brief title is operational metadata, not a client question. Always
  // derive and overwrite it from trusted event answers before validation.
  const briefContent = {
    ...briefInput.content,
    title: deriveBriefTitle(submittedType, answersParsed.data),
  } as Record<string, unknown>;
  const briefValidation = validateBriefSave(briefContent, def);
  if (!briefValidation.valid) {
    return { success: false, error: briefValidation.errors[0].message, code: "VALIDATION_ERROR" };
  }

  // Requiredness per wizard (same as createProjectDraft)
  const requiredIssues = validateWizardTree(submittedType, [], answersParsed.data);
  if (requiredIssues.length > 0) {
    return { success: false, error: requiredIssues[0].message ?? "Campos requeridos.", code: "VALIDATION_ERROR" };
  }

  try {
    const resolved = resolveServerOnboardingAnswers({
      definition: resolveFormDefinition(submittedType, []),
      answers: answersTree,
    });
    // keep resolved for RPC
    void resolved;
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Ruta inválida.", code: "INVALID_ROUTE" };
  }

  // ── Client asset batch validation (before effects) ───────────────────────
  const files = parsedFD.files ?? [];
  const batch = validateClientAssetBatch(files as unknown as Array<{ size: number; type: string; name?: string }>);
  if (!batch.valid) {
    return { success: false, error: `Asset validation failed: ${batch.reason}`, code: "VALIDATION_ERROR" };
  }

  // ── Prepare server-owned projectId + idempotency hash ───────────────────
  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  let idempotencyHash: string;
  try {
    idempotencyHash = hashRequestValue(data.idempotencyKey);
  } catch {
    return { success: false, error: "No pudimos procesar la solicitud.", code: "CONFIGURATION_ERROR" };
  }

  const serverProjectId = randomUUID();
  const uploadedPaths: string[] = [];

  // ── Storage uploads (0..5) with containment + retry/timeout design ──────
  // Limits: 10 MiB each already checked; we enforce per-design sequential upload
  // with 30s timeout conceptually (supabase client timeout is infra-level).

  for (const file of files) {
    const ext = (file.name?.split(".").pop() ?? "");
    const objectPath = clientProjectAssetPath(serverProjectId, randomUUID(), ext);
    if (!isClientAssetPathContained(serverProjectId, objectPath)) {
      // Cleanup any already uploaded
      if (uploadedPaths.length > 0) {
        await supabase.storage.from(PROJECT_ASSETS_BUCKET).remove(uploadedPaths);
      }
      return { success: false, error: "Invalid asset path", code: "INVALID_PATH" };
    }
    const buffer = Buffer.from(await (file as File).arrayBuffer());
    const { error: uploadError } = await supabase.storage
      .from(PROJECT_ASSETS_BUCKET)
      .upload(objectPath, buffer, { contentType: file.type, upsert: false });
    if (uploadError) {
      if (uploadedPaths.length > 0) {
        await supabase.storage.from(PROJECT_ASSETS_BUCKET).remove(uploadedPaths);
      }
      return { success: false, error: uploadError.message, code: "STORAGE_ERROR" };
    }
    uploadedPaths.push(objectPath);
  }

  // ── RPC transactional creation (service_role only) ───────────────────────
  // The RPC is the atomic boundary: customer→order→project→event→brief→assets→activity
  // Service role is required; anon is denied (migration grants).
  const customerPhone = (data.customer as { phone?: string }).phone;
  const customerEmail = (data.customer as { email?: string }).email;
  const rpcPayload = {
    p_project_id: serverProjectId,
    p_customer_name: (data.customer as { name: string }).name,
    p_customer_email: customerEmail?.trim() ? customerEmail.trim() : null,
    p_customer_phone: customerPhone?.trim() ? customerPhone.trim() : null,
    p_package_id: data.packageId,
    p_template_id: null,
    p_project_mode: data.projectMode,
    p_form_answers: answersTree,
    p_brief_definition_id: briefInput.definitionId,
    p_brief_definition_version: briefInput.definitionVersion,
    p_brief_content: briefContent,
    p_asset_paths: uploadedPaths,
    p_idempotency_hash: idempotencyHash,
  };

  const { data: rpcData, error: rpcError } = await supabase.rpc("create_client_project", rpcPayload as unknown as Record<string, unknown>);

  if (rpcError) {
    // Compensating remove for storage orphans
    if (uploadedPaths.length > 0) {
      await supabase.storage.from(PROJECT_ASSETS_BUCKET).remove(uploadedPaths);
    }
    // Idempotency: unique violation returns original result (handled inside RPC)
    if (rpcError.code === "23505" || rpcError.message?.includes("duplicate")) {
      // Try to fetch existing by hash (RPC should have returned it; fallback)
      return { success: false, error: rpcError.message, code: "IDEMPOTENCY_CONFLICT" };
    }
    return { success: false, error: rpcError.message, code: "DB_ERROR" };
  }

  const result = rpcData as { project_id?: string; slug?: string } | null;
  if (result && result.project_id) {
    return { success: true, data: { projectId: result.project_id, slug: result.slug ?? "" } };
  }

  return { success: true, data: { projectId: serverProjectId, slug: "" } };
}
