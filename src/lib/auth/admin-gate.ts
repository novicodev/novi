import { createClient } from "@/lib/supabase/server";
import { hasAdminAccess } from "@/lib/auth/authorization";

/**
 * Shared server-side admin gate — MUST run before ANY data access (fail
 * closed). Every project workspace action uses this gate; the RLS-bypassing
 * service-role client is never created on gate failure.
 */

export type AdminGateResult =
  | { success: true; authorized: true; data: { user_id: string } }
  | { success: false; authorized: false; error: string; code: string };

/**
 * Verify the requesting user has admin role via app_metadata.
 * Must run BEFORE any data access — fail closed.
 */
export async function requireAdminGate(): Promise<AdminGateResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user || !hasAdminAccess(data.user)) {
      return {
        success: false,
        error: "Admin authorization required",
        code: "UNAUTHORIZED",
        authorized: false,
      };
    }
    return {
      success: true,
      data: { user_id: data.user.id },
      authorized: true,
    };
  } catch {
    return {
      success: false,
      error: "Authentication required",
      code: "UNAUTHORIZED",
      authorized: false,
    };
  }
}