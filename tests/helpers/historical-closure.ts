import type { SupabaseClient } from "@supabase/supabase-js";

/** Seed an ALREADY closed synthetic historical agreement, without calling the new-sale API. */
export async function seedHistoricalClosure(service: SupabaseClient, input: {
  requestId: string; design: string; eventName: string; snapshot: object | null;
  total: number; deposit: number | null; addons: readonly string[]; actorId: string; expectedUpdatedAt: string;
}) {
  const request = await service.from("service_requests").select("event_type").eq("id", input.requestId).single();
  if (request.error) throw request.error;
  const customer = await service.from("customers").insert({ name: "Historical synthetic" }).select("id").single();
  if (customer.error) throw customer.error;
  const order = await service.from("orders").insert({ customer_id: customer.data.id, total: input.total,
    deposit_amount: input.deposit, confirmed_addons: input.addons, currency: "COP", status: "draft", commercial_snapshot: input.snapshot }).select("id").single();
  if (order.error) throw order.error;
  const slug = `historical-${crypto.randomUUID()}`;
  const project = await service.from("projects").insert({ customer_id: customer.data.id, order_id: order.data.id,
    project_mode: "shared-runtime", status: "draft", slug, catalog_design_id: input.design, onboarding_flow: "catalog-production-v1" }).select("id").single();
  if (project.error) throw project.error;
  const event = await service.from("events").insert({ project_id: project.data.id, slug, name: input.eventName, type: request.data.event_type,
    form_answers: { type: request.data.event_type }, invitation_config: {} }).select("id").single();
  if (event.error) throw event.error;
  const linked = await service.from("service_requests").update({ project_id: project.data.id, status: "converted" }).eq("id", input.requestId);
  if (linked.error) throw linked.error;
  const activity = await service.from("project_activity").insert({ project_id: project.data.id, actor_user_id: input.actorId,
    actor_kind: "admin", event_type: "project_created_from_request", metadata: { expected_updated_at: input.expectedUpdatedAt.replace("T", " ").replace(/Z$|\+00:00$/, "+00").replace(/(\.\d*?[1-9])0+(?=\+)/, "$1").replace(/\.0+(?=\+)/, ""), service_request_id: input.requestId } });
  if (activity.error) throw activity.error;
  return { data: { project_id: project.data.id, event_id: event.data.id, existing: true, slug }, error: null };
}
