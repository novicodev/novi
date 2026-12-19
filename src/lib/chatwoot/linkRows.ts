import type { createServiceRoleClient } from "@/lib/supabase/server";
import type { LinkRows } from "./linkConversation";
import { toE164 } from "./phone";

type Db = ReturnType<typeof createServiceRoleClient>;

const CUSTOMER_SCAN_LIMIT = 5000;
const OPEN_REQUEST_LIMIT = 500;

function rowsOrThrow<T>(result: { data: T[] | null; error: unknown }, what: string): T[] {
  if (result.error) throw new Error(`Chatwoot link: could not read ${what}`);
  return result.data ?? [];
}

/**
 * Reads only what matching a phone needs. Phones are free text, so customers
 * are scanned and normalized here; volume is small (one-person business).
 */
export async function loadLinkRows(db: Db, phone: string): Promise<LinkRows> {
  const target = toE164(phone);
  const allCustomers = rowsOrThrow(
    await db.from("customers").select("id, phone, chatwoot_contact_id").not("phone", "is", null).limit(CUSTOMER_SCAN_LIMIT),
    "customers",
  ) as LinkRows["customers"];
  const customers = allCustomers.filter((c) => toE164(c.phone) === target);
  const customerIds = customers.map((c) => c.id);

  const projects = customerIds.length
    ? rowsOrThrow(await db.from("projects").select("id, customer_id, order_id, status, created_at").in("customer_id", customerIds), "projects") as LinkRows["projects"]
    : [];
  const projectIds = projects.map((p) => p.id);
  const orderIds = projects.map((p) => p.order_id).filter((id): id is string => Boolean(id));
  const requestColumns = "id, project_id, public_ref, contact_channel, contact_value, created_at";

  const [orders, events, projectRequests, openRequests] = await Promise.all([
    orderIds.length ? db.from("orders").select("id, status").in("id", orderIds) : Promise.resolve({ data: [], error: null }),
    projectIds.length
      ? db.from("events").select("project_id, status, runtime_draft_fingerprint, runtime_published_fingerprint").in("project_id", projectIds)
      : Promise.resolve({ data: [], error: null }),
    projectIds.length ? db.from("service_requests").select(requestColumns).in("project_id", projectIds) : Promise.resolve({ data: [], error: null }),
    db.from("service_requests").select(requestColumns).is("project_id", null).eq("contact_channel", "whatsapp")
      .order("created_at", { ascending: false }).limit(OPEN_REQUEST_LIMIT),
  ]);

  return {
    customers,
    projects,
    orders: rowsOrThrow(orders, "orders") as LinkRows["orders"],
    events: rowsOrThrow(events, "events") as LinkRows["events"],
    requests: [
      ...rowsOrThrow(projectRequests, "requests"),
      ...rowsOrThrow(openRequests, "requests"),
    ] as LinkRows["requests"],
  };
}

export async function saveCustomerContactId(db: Db, customerId: string, contactId: number): Promise<void> {
  const { error } = await db.from("customers").update({ chatwoot_contact_id: contactId }).eq("id", customerId);
  if (error) throw new Error("Chatwoot link: could not save contact id");
}
