"use server";

import { webcrypto } from "node:crypto";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { validateSlug } from "@/lib/slug";
import { organizerEmail } from "@/lib/organizer/credentials";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "./events";

const PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_";
const PASSWORD_LENGTH = 24;

export interface OrganizerAccountRow {
  id: string;
  user_id: string;
  slug: string;
  project_id: string | null;
  status: "active" | "revoked";
  created_at: string;
  updated_at: string;
}

export interface OrganizerRsvpLinkConfig {
  slug: string;
  eventName?: string | null;
  deploymentRef: string | null;
  routeRef: string | null;
  fallbackSiteUrl: string;
}

function normalizeSlug(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const slug = value.trim().toLowerCase();
  return validateSlug(slug).valid ? slug : null;
}

function generatePassword(): string {
  const cutoff = 256 - (256 % PASSWORD_ALPHABET.length);
  let password = "";
  while (password.length < PASSWORD_LENGTH) {
    const bytes = new Uint8Array(PASSWORD_LENGTH * 2);
    webcrypto.getRandomValues(bytes);
    for (const byte of bytes) {
      // Rejection sampling avoids modulo bias when the alphabet is not 2^n.
      if (byte < cutoff) password += PASSWORD_ALPHABET[byte % PASSWORD_ALPHABET.length];
      if (password.length === PASSWORD_LENGTH) return password;
    }
  }
  return password;
}

async function authorizedServiceClient(): Promise<
  | { ok: true; userId: string; supabase: ReturnType<typeof createServiceRoleClient> }
  | { ok: false; error: string; code: string }
> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { ok: false, error: gate.error, code: gate.code };
  try {
    return { ok: true, userId: gate.data.user_id, supabase: createServiceRoleClient() };
  } catch {
    return { ok: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }
}

export async function listOrganizerAccounts(): Promise<ActionResult<OrganizerAccountRow[]>> {
  const client = await authorizedServiceClient();
  if (!client.ok) return { success: false, error: client.error, code: client.code };

  const { data, error } = await client.supabase
    .from("organizer_accounts")
    .select("id, user_id, slug, project_id, status, created_at, updated_at")
    .order("created_at", { ascending: false });
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };
  return { success: true, data: (data ?? []) as OrganizerAccountRow[] };
}

export async function createOrganizerAccount(slugInput: unknown, projectId?: string): Promise<
  ActionResult<{ account: OrganizerAccountRow; password: string }>
> {
  const slug = normalizeSlug(slugInput);
  if (!slug) return { success: false, error: "Slug inválido", code: "VALIDATION_ERROR" };

  const client = await authorizedServiceClient();
  if (!client.ok) return { success: false, error: client.error, code: client.code };

  if (projectId) {
    const { data: project, error: projectError } = await client.supabase.from("projects").select("id, slug").eq("id", projectId).maybeSingle();
    if (projectError) return { success: false, error: projectError.message, code: "DB_ERROR" };
    if (!project) return { success: false, error: "Proyecto no encontrado", code: "NOT_FOUND" };
    if (project.slug !== slug) return { success: false, error: "El slug no corresponde al proyecto", code: "VALIDATION_ERROR" };
    const access = await client.supabase.rpc("private_guest_management_allowed", { p_slug: slug });
    if (access.error || typeof access.data !== "boolean") return { success: false, error: "No pudimos verificar el acceso. Recarga antes de crear credenciales.", code: "DB_ERROR" };
    if (!access.data) return { success: false, error: "Gestión de invitados no habilitada. Revisa activación, condición comercial y permisos del proyecto.", code: "FORBIDDEN" };

  }

  const { data: existing, error: lookupError } = await client.supabase
    .from("organizer_accounts")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (lookupError) return { success: false, error: lookupError.message, code: "DB_ERROR" };
  if (existing) return { success: false, error: "Ese slug ya tiene una cuenta", code: "CONFLICT" };
  if (projectId) {
    const { data: existingProject } = await client.supabase.from("organizer_accounts").select("id").eq("project_id", projectId).maybeSingle();
    if (existingProject) return { success: false, error: "Este proyecto ya tiene un acceso", code: "CONFLICT" };
  }

  const password = generatePassword();
  const { data: created, error: createError } = await client.supabase.auth.admin.createUser({
    email: organizerEmail(slug),
    password,
    email_confirm: true,
    user_metadata: { username: slug },
  });
  if (createError || !created.user) {
    return { success: false, error: createError?.message ?? "No se pudo crear la cuenta", code: "AUTH_ERROR" };
  }

  const { data: account, error: insertError } = await client.supabase
    .from("organizer_accounts")
    .insert({ user_id: created.user.id, slug, project_id: projectId ?? null, created_by: client.userId })
    .select("id, user_id, slug, project_id, status, created_at, updated_at")
    .single();
  if (insertError) {
    await client.supabase.auth.admin.deleteUser(created.user.id);
    return { success: false, error: insertError.message, code: "DB_ERROR" };
  }
  return { success: true, data: { account: account as OrganizerAccountRow, password } };
}

export async function getOrganizerAccountForProject(projectId: string): Promise<ActionResult<OrganizerAccountRow | null>> {
  const client = await authorizedServiceClient();
  if (!client.ok) return { success: false, error: client.error, code: client.code };
  const { data, error } = await client.supabase.from("organizer_accounts").select("id, user_id, slug, project_id, status, created_at, updated_at").eq("project_id", projectId).maybeSingle();
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };
  return { success: true, data: data as OrganizerAccountRow | null };
}

/** Resolve only the public link metadata for the currently signed-in organizer. */
export async function getOrganizerRsvpLinkConfig(): Promise<OrganizerRsvpLinkConfig | null> {
  try {
    const sessionClient = await createClient();
    const { data: authData, error: authError } = await sessionClient.auth.getUser();
    if (authError || !authData.user) return null;

    const service = createServiceRoleClient();
    const { data: account, error: accountError } = await service
      .from("organizer_accounts")
      .select("slug, project_id, status")
      .eq("user_id", authData.user.id)
      .maybeSingle();
    if (accountError || !account || account.status !== "active") return null;

    const implementation = account.project_id
      ? (await service
          .from("project_invitation_implementations")
          .select("deployment_ref, route_ref")
          .eq("project_id", account.project_id)
          .eq("kind", "astro")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()).data
      : null;

    const eventQuery = service.from("events").select("name");
    const event = await (account.project_id
      ? eventQuery.eq("project_id", account.project_id)
      : eventQuery.eq("slug", account.slug)).limit(1).maybeSingle();

    return {
      slug: account.slug,
      eventName: event.data?.name ?? null,
      deploymentRef: implementation?.deployment_ref ?? null,
      routeRef: implementation?.route_ref ?? null,
      fallbackSiteUrl: process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000",
    };
  } catch {
    return null;
  }
}

export async function regenerateOrganizerPassword(accountId: string): Promise<ActionResult<{ password: string }>> {
  const client = await authorizedServiceClient();
  if (!client.ok) return { success: false, error: client.error, code: client.code };
  if (!accountId.trim()) return { success: false, error: "Cuenta inválida", code: "VALIDATION_ERROR" };

  const { data: account, error: lookupError } = await client.supabase
    .from("organizer_accounts")
    .select("user_id")
    .eq("id", accountId)
    .maybeSingle();
  if (lookupError) return { success: false, error: lookupError.message, code: "DB_ERROR" };
  if (!account) return { success: false, error: "Cuenta no encontrada", code: "NOT_FOUND" };

  const password = generatePassword();
  const { error } = await client.supabase.auth.admin.updateUserById(account.user_id, { password });
  if (error) return { success: false, error: error.message, code: "AUTH_ERROR" };
  await client.supabase.auth.admin.signOut(account.user_id, "global");
  return { success: true, data: { password } };
}

export async function setOrganizerAccountStatus(
  accountId: string,
  status: "active" | "revoked",
): Promise<ActionResult<null>> {
  if (status !== "active" && status !== "revoked") {
    return { success: false, error: "Estado inválido", code: "VALIDATION_ERROR" };
  }
  const client = await authorizedServiceClient();
  if (!client.ok) return { success: false, error: client.error, code: client.code };

  const { data: account, error } = await client.supabase
    .from("organizer_accounts")
    .update({ status })
    .eq("id", accountId)
    .select("user_id")
    .maybeSingle();
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };
  if (!account) return { success: false, error: "Cuenta no encontrada", code: "NOT_FOUND" };
  if (status === "revoked") await client.supabase.auth.admin.signOut(account.user_id, "global");
  return { success: true, data: null };
}
