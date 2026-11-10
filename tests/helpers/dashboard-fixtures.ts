import { createHash, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Synthetic, run-owned rows only. Call after the local-stack write guard. */
export async function dashboardFixtures(service: SupabaseClient, actorId: string) {
  const tag = randomUUID().slice(0, 8);
  const requestIds: string[] = [];
  const projectIds: string[] = [];
  const orderIds: string[] = [];
  const customerIds: string[] = [];
  function checked<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
    if (result.error || !result.data) throw new Error(result.error?.message ?? "Missing fixture row");
    return result.data;
  }
  async function request(name: string, status: string, projectId: string | null = null) {
    const nonce = randomUUID();
    const row = checked(await service.from("service_requests").insert({
      public_ref: `sol-${nonce.replaceAll("-", "").slice(0, 12)}`,
      idempotency_hash: createHash("sha256").update(nonce).digest("hex"),
      contact_name: `${name} ${tag}`, contact_channel: "email", contact_value: `${nonce}@novi.test`,
      event_type: "boda", consent_at: new Date().toISOString(), status, project_id: projectId,
      source: "dashboard-fixture", created_at: "2020-01-01T00:00:00Z",
    }).select("id").single());
    requestIds.push(row.id);
    return row.id as string;
  }
  const template = checked(await service.from("templates").select("id").limit(1).single());
  async function project(name: string, paid: number, status = "draft", accessStatus?: string) {
    const customer = checked(await service.from("customers").insert({ name: `${name} ${tag}` }).select("id").single());
    customerIds.push(customer.id);
    const order = checked(await service.from("orders").insert({ customer_id: customer.id, total: 100000,
      deposit_amount: 50000, currency: "COP", status: "draft", confirmed_addons: [],
    }).select("id").single());
    orderIds.push(order.id);
    const p = checked(await service.from("projects").insert({ customer_id: customer.id, order_id: order.id,
      slug: `dashboard-${name.toLowerCase()}-${tag}`, status, project_mode: "legacy-template", template_id: template.id,
      updated_at: "2020-01-01T00:00:00Z",
    }).select("id").single());
    projectIds.push(p.id);
    const requestId = await request(name, "converted", p.id);
    checked(await service.from("project_payments").insert({ project_id: p.id, amount: paid,
      payment_type: "deposit", method: "other", status: "confirmed", paid_at: new Date().toISOString(),
      source: "gateway", provider: "local-fixture", external_id: randomUUID(),
    }).select("id").single());
    if (accessStatus) checked(await service.from("project_onboarding_access").insert({ project_id: p.id,
      token_hash: createHash("sha256").update(randomUUID()).digest("hex"), issued_by: actorId,
      status: accessStatus, created_at: "2020-01-01T00:00:00Z",
    }).select("id").single());
    return { id: p.id as string, requestId, name: `${name} ${tag}` };
  }
  async function cleanup() {
    if (requestIds.length) await service.from("service_requests").delete().in("id", requestIds);
    if (projectIds.length) {
      await service.from("project_payments").delete().in("project_id", projectIds);
      await service.from("projects").delete().in("id", projectIds);
    }
    if (orderIds.length) await service.from("orders").delete().in("id", orderIds);
    if (customerIds.length) await service.from("customers").delete().in("id", customerIds);
  }
  try {
    const qualified = await request("Qualified", "qualified");
    const converted = await request("Broken", "converted");
    const followup = await request("Followup", "new");
    const unpaid = await project("Unpaid", 20000, "ready");
    const activation = await project("Activation", 50000);
    const waiting = await project("Waiting", 50000, "draft", "active");
    const ready = await project("Ready", 50000, "ready", "completed");
    return { tag, qualified, converted, followup, unpaid, activation, waiting, ready, projectIds, cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}
