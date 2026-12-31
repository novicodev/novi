import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { chatwootConfig, chatwootContactUrl } from "./config";

/**
 * Chatwoot page of the order's customer, or null. Read apart from the order on
 * purpose: if the column is not in the database yet, only the button is
 * missing and the order still opens. Call it only after the admin gate.
 */
export async function readConversationUrl(projectId: string): Promise<string | null> {
  const config = chatwootConfig();
  if (!config) return null;
  try {
    const { data, error } = await createServiceRoleClient().from("projects")
      .select("customers(chatwoot_contact_id)").eq("id", projectId).maybeSingle();
    const contactId = (data as { customers?: { chatwoot_contact_id?: unknown } | null } | null)?.customers?.chatwoot_contact_id;
    return !error && typeof contactId === "number" ? chatwootContactUrl(config, contactId) : null;
  } catch {
    return null;
  }
}
