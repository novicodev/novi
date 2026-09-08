import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serviceClient } from "./helpers";
import { assertLocalNoviStack, GuardError, loadTestEnv } from "../helpers/test-env";

let reachable = false;
try {
  await assertLocalNoviStack(loadTestEnv());
  reachable = true;
} catch (error) {
  if (!(error instanceof GuardError)) throw error;
}
const maybe = reachable ? describe : describe.skip;

maybe("set_project_agreed_total RPC", () => {
  let service: SupabaseClient;
  let customerId: string;
  let orderId: string;
  let projectId: string;
  let packageId: string;
  let templateId: string;

  beforeAll(async () => {
    service = serviceClient();
    packageId = (await service.from("packages").select("id").limit(1).single()).data!.id;
    templateId = (await service.from("templates").select("id").limit(1).single()).data!.id;
    customerId = (await service.from("customers").insert({ name: `Agreed total ${Date.now()}` }).select("id").single()).data!.id;
    orderId = (await service.from("orders").insert({ customer_id: customerId, package_id: packageId, total: null }).select("id").single()).data!.id;
    projectId = (await service.from("projects").insert({ customer_id: customerId, order_id: orderId, package_id: packageId, template_id: templateId, slug: `agreed-total-${Date.now()}` }).select("id").single()).data!.id;
  });

  afterAll(async () => {
    await service.from("projects").delete().eq("id", projectId);
    await service.from("orders").delete().eq("id", orderId);
    await service.from("customers").delete().eq("id", customerId);
  });

  it("distinguishes NULL, zero, and an agreed positive total with an atomic audit entry", async () => {
    const actor = "00000000-0000-0000-0000-000000000000";
    const first = await service.rpc("set_project_agreed_total", { p_project_id: projectId, p_total: 0, p_actor_user_id: actor });
    expect(first.error).toBeNull();
    expect(first.data).toMatchObject({ total: 0, changed: true });
    const activity = await service.from("project_activity").select("event_type, metadata, actor_user_id").eq("project_id", projectId).eq("event_type", "project_agreed_total_set").single();
    expect(activity.data).toMatchObject({ actor_user_id: actor, metadata: { previous_total: null, new_total: 0, currency: "COP" } });

    const second = await service.rpc("set_project_agreed_total", { p_project_id: projectId, p_total: 250000, p_actor_user_id: actor });
    expect(second.error).toBeNull();
    expect(second.data).toMatchObject({ total: 250000, changed: true });
    const reset = await service.rpc("set_project_agreed_total", { p_project_id: projectId, p_total: null, p_actor_user_id: actor });
    expect(reset.error).toBeNull();
    expect(reset.data).toMatchObject({ total: null, changed: true });
  });

  it("rejects a negative total and a second project using the same order", async () => {
    const negative = await service.rpc("set_project_agreed_total", { p_project_id: projectId, p_total: -1, p_actor_user_id: "00000000-0000-0000-0000-000000000000" });
    expect(negative.error).not.toBeNull();
    const duplicate = await service.from("projects").insert({ customer_id: customerId, order_id: orderId, package_id: packageId, template_id: templateId, slug: `duplicate-order-${Date.now()}` });
    expect(duplicate.error).not.toBeNull();
  });
});
