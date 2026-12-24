import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveCommercialAccess, type ProjectEntitlementGrant } from "./entitlements";

type AccessProject = { catalog_design_id: string | null; onboarding_flow: string | null; project_mode: string | null };

/** The one interpretation of a project's grants; fails closed on any unreadable or contradictory row. */
export function resolveProjectCommercialAccess(
  { data: project, error }: { data: AccessProject | null; error: unknown },
  { data: grants, error: grantError }: { data: unknown[] | null; error: unknown },
) {
  if (error || grantError || !project) throw new Error("Commercial access unavailable");
  const resolved = resolveCommercialAccess({ projectGrants: (grants ?? []) as ProjectEntitlementGrant[] });
  if (resolved.issues.length) throw new Error("Invalid commercial access");
  return { ...resolved, catalogDesignId: project.catalog_design_id, production: project.project_mode === "shared-runtime" && project.onboarding_flow === "catalog-production-v1" };
}

/** Shared server boundary; never accepts commercial grants from client answers. */
export async function loadProjectCommercialAccess(supabase: SupabaseClient, projectId: string) {
  const [project, grants] = await Promise.all([
    supabase.from("projects").select("catalog_design_id, onboarding_flow, project_mode").eq("id", projectId).maybeSingle(),
    supabase.from("project_entitlement_grants").select("entitlement, source").eq("project_id", projectId),
  ]);
  return resolveProjectCommercialAccess(project, grants);
}
