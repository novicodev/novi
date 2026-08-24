import { createClient } from "@/lib/supabase/server";

/** Keep the server-side gate aligned with the events RLS admin policy. */
export function hasAdminAccess(user: unknown): boolean {
  if (!user || typeof user !== "object") return false;
  const candidate = user as {
    id?: unknown;
    app_metadata?: { role?: unknown };
  };
  return Boolean(candidate.id && candidate.app_metadata?.role === "admin");
}

export async function getAuthorizedClient() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !hasAdminAccess(data.user)) return null;
    return supabase;
  } catch {
    return null;
  }
}

export async function requireAdmin(): Promise<boolean> {
  return (await getAuthorizedClient()) !== null;
}
