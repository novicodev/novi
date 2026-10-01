/** Daily server-side job. Configure trusted environment; never run in browser. */
import { createClient } from "@supabase/supabase-js";
const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Server credentials required");
const client = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await client.rpc("claim_expired_request_intakes", { p_request_id: null });
if (error) throw error;
for (const draft of data ?? []) {
  if (draft.storage_paths.length) {
    const removed = await client.storage.from("project-assets").remove(draft.storage_paths);
    if (removed.error) throw removed.error;
  }
  const deleted = await client.from("request_intake_assets").delete().eq("request_id", draft.request_id);
  if (deleted.error) throw deleted.error;
  const cleared = await client.from("request_intakes").update({ form_answers: {} }).eq("request_id", draft.request_id).eq("status", "revoked");
  if (cleared.error) throw cleared.error;
  const request = await client.from("service_requests").update({ intake_state: "revoked" }).eq("id", draft.request_id).is("project_id", null);
  if (request.error) throw request.error;
}
console.info("Expired intake cleanup completed", { count: data?.length ?? 0 });
