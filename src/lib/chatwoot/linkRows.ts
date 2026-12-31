import type { createServiceRoleClient } from "@/lib/supabase/server";
import type { LinkLookup, LinkRows } from "./linkConversation";
import { toE164 } from "./phone";

type Db = ReturnType<typeof createServiceRoleClient>;

const CUSTOMER_SCAN_LIMIT = 5000;
const OPEN_REQUEST_LIMIT = 500;

function rowsOrThrow<T>(result: { data: T[] | null; error: unknown }, what: string): T[] {
  if (result.error) throw new Error(`Chatwoot link: could not read ${what}`);
  return result.data ?? [];
}

const CUSTOMER_COLUMNS = "id, phone, chatwoot_contact_id";
const REQUEST_COLUMNS = "id, project_id, public_ref, contact_channel, contact_value, created_at";

/**
 * Reads only what matching a phone or a request reference needs. Phones are
 * free text, so customers are scanned and normalized here; volume is small
 * (one-person business).
 */
export async function loadLinkRows(db: Db, { phone, references }: LinkLookup): Promise<LinkRows> {
  const [scanned, referenced] = await Promise.all([
    phone ? db.from("customers").select(CUSTOMER_COLUMNS).not("phone", "is", null).limit(CUSTOMER_SCAN_LIMIT) : Promise.resolve({ data: [], error: null }),
    references.length ? db.from("service_requests").select(REQUEST_COLUMNS).in("public_ref", references) : Promise.resolve({ data: [], error: null }),
  ]);
  const customers = (rowsOrThrow(scanned, "customers") as LinkRows["customers"]).filter((c) => toE164(c.phone) === phone);
  const referencedRequests = rowsOrThrow(referenced, "requests") as LinkRows["requests"];

  const referencedProjectIds = referencedRequests.map((r) => r.project_id).filter((id): id is string => Boolean(id));
  if (referencedProjectIds.length) {
    const owners = rowsOrThrow(await db.from("projects").select("customer_id").in("id", referencedProjectIds), "projects") as { customer_id: string }[];
    const missing = [...new Set(owners.map((o) => o.customer_id))].filter((id) => id && !customers.some((c) => c.id === id));
    if (missing.length) {
      customers.push(...rowsOrThrow(await db.from("customers").select(CUSTOMER_COLUMNS).in("id", missing), "customers") as LinkRows["customers"]);
    }
  }
  const customerIds = customers.map((c) => c.id);

  const projects = customerIds.length
    ? rowsOrThrow(await db.from("projects").select("id, customer_id, order_id, status, created_at").in("customer_id", customerIds), "projects") as LinkRows["projects"]
    : [];
  const projectIds = projects.map((p) => p.id);
  const orderIds = projects.map((p) => p.order_id).filter((id): id is string => Boolean(id));

  const [orders, events, projectRequests, openRequests] = await Promise.all([
    orderIds.length ? db.from("orders").select("id, status").in("id", orderIds) : Promise.resolve({ data: [], error: null }),
    projectIds.length
      ? db.from("events").select("project_id, status, runtime_draft_fingerprint, runtime_published_fingerprint").in("project_id", projectIds)
      : Promise.resolve({ data: [], error: null }),
    projectIds.length ? db.from("service_requests").select(REQUEST_COLUMNS).in("project_id", projectIds) : Promise.resolve({ data: [], error: null }),
    phone
      ? db.from("service_requests").select(REQUEST_COLUMNS).is("project_id", null).eq("contact_channel", "whatsapp")
        .order("created_at", { ascending: false }).limit(OPEN_REQUEST_LIMIT)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const requests = [
    ...referencedRequests,
    ...rowsOrThrow(projectRequests, "requests"),
    ...rowsOrThrow(openRequests, "requests"),
  ] as LinkRows["requests"];

  return {
    customers,
    projects,
    orders: rowsOrThrow(orders, "orders") as LinkRows["orders"],
    events: rowsOrThrow(events, "events") as LinkRows["events"],
    requests: [...new Map(requests.map((r) => [r.id, r])).values()],
  };
}

export async function saveCustomerContactId(db: Db, customerId: string, contactId: number): Promise<void> {
  const { error } = await db.from("customers").update({ chatwoot_contact_id: contactId }).eq("id", customerId);
  if (error) throw new Error("Chatwoot link: could not save contact id");
}
