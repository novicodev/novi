import "server-only";
import { after } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { capiConfig, deliverCapi } from "./capi";

/** Only persisted event IDs enter this path. Durable evidence survives callback failure. */
export function scheduleCapiEvent(eventId: string | undefined) {
  try {
    const config = capiConfig();
    if (!eventId || !config) return;
    after(async () => {
      try { await deliverCapi(createServiceRoleClient(), config, fetch, eventId); }
      catch { console.warn("meta_capi immediate delivery deferred to recovery"); }
    });
  } catch { console.warn("meta_capi immediate scheduling deferred to recovery"); }
}

/** Payment actions call this only after the ledger transaction succeeds. */
export function scheduleCapiPurchase(projectId: string) {
  try {
    const config = capiConfig();
    if (!config) return;
    after(async () => {
      try {
        const db = createServiceRoleClient();
        const project = await db.from("projects").select("order_id").eq("id", projectId).single();
        if (project.error) throw new Error("project_unavailable");
        if (!project.data?.order_id) return;
        const order = await db.from("orders").select("analytics_conversion").eq("id", project.data.order_id).single();
        if (order.error) throw new Error("order_unavailable");
        const eventId = order.data?.analytics_conversion?.event_id;
        if (eventId) await deliverCapi(db, config, fetch, eventId);
      } catch { console.warn("meta_capi immediate purchase deferred to recovery"); }
    });
  } catch { console.warn("meta_capi immediate scheduling deferred to recovery"); }
}
