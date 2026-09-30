import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveCommercialAccess, type ProjectEntitlementGrant } from "./entitlements";

/** Shared server boundary; never accepts commercial grants from client answers. */
export async function loadProjectCommercialAccess(supabase: SupabaseClient, projectId: string) {
  const [{ data: project, error }, { data: grants, error: grantError }] = await Promise.all([
    supabase.from("projects").select("catalog_design_id, onboarding_flow, project_mode, packages(capabilities)").eq("id", projectId).maybeSingle(),
    supabase.from("project_entitlement_grants").select("entitlement, source").eq("project_id", projectId),
  ]);
  if (error || grantError || !project) throw new Error("Commercial access unavailable");
  const pkg = project.packages as unknown as { capabilities?: string[] } | null;
  const resolved = resolveCommercialAccess({ packageCapabilities: pkg?.capabilities ?? [], projectGrants: (grants ?? []) as ProjectEntitlementGrant[] });
  if (resolved.issues.length) throw new Error("Invalid commercial access");
  return { ...resolved, catalogDesignId: project.catalog_design_id as string | null, production: project.project_mode === "shared-runtime" && project.onboarding_flow === "catalog-production-v1" };
}
