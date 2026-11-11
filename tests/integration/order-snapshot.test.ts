import { hashOnboardingToken } from "@/lib/onboarding/access";
import { beforeAll, describe, expect, it } from "vitest";
import { serviceClient, anonClient, plainUserClient } from "./helpers";
import { syntheticAstroOrder as buildOrderSnapshot } from "../helpers/commercial-fixtures";

const service = serviceClient();
let actorId: string;
beforeAll(async () => {
  actorId = (await service.auth.admin.listUsers({ perPage: 1000 })).data.users.find((user) => user.app_metadata.role === "admin")!.id;
});
async function requestArgs() {
  const request = await service.from("service_requests").insert({
    public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
    idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "Snapshot fixture", contact_channel: "email",
    contact_value: "snapshot@novi.test", event_type: "xv", consent_at: new Date().toISOString(),
    source: "integration", status: "qualified", catalog_design_id: "jardin-encantado", requested_addons: ["music"],
  }).select("id,updated_at").single();
  expect(request.error).toBeNull();
  const snapshot = buildOrderSnapshot({ eventName: "XV fixture", catalogDesignId: "cielo-floral", confirmedAddonIds: ["novi-rsvp", "animated-envelope"], agreedTotal: 99900, adjustmentReason: "Convenio comercial", paymentMode: "half" });
  return { p_request_id: request.data!.id, p_event_name: "XV fixture", p_catalog_design_id: "cielo-floral",
    p_total: snapshot.agreedTotal, p_deposit: snapshot.payment.amount, p_confirmed_addons: ["novi-rsvp", "animated-envelope"],
    p_commercial_snapshot: snapshot, p_expected_updated_at: request.data!.updated_at, p_actor_user_id: actorId };
}
describe("transactional commercial snapshot", () => {
  it("requires a coherent snapshot and rolls back invalid confirmation", async () => {
    const args = await requestArgs();
    expect((await service.rpc("confirm_base_invitation_request", { ...args, p_commercial_snapshot: null })).error?.message).toContain("Invalid commercial snapshot");
    expect((await service.rpc("confirm_base_invitation_request", { ...args, p_commercial_snapshot: { ...args.p_commercial_snapshot, calculatedTotal: 1 } })).error?.message).toContain("Inconsistent commercial snapshot");
    expect((await service.from("service_requests").select("project_id,status").eq("id", args.p_request_id).single()).data).toEqual({ project_id: null, status: "qualified" });
  });
  it("confirms concurrently once, freezes breakdown and preserves requested versus final design", async () => {
    const args = await requestArgs();
    const results = await Promise.all([service.rpc("confirm_base_invitation_request", args), service.rpc("confirm_base_invitation_request", args)]);
    expect(results.map(({ error }) => error)).toEqual([null, null]);
    expect(results.map(({ data }) => data.existing).sort()).toEqual([false, true]);
    const projectId = results[0].data.project_id;
    const project = await service.from("projects").select("order_id,catalog_design_id").eq("id", projectId).single();
    expect(project.data?.catalog_design_id).toBe("cielo-floral");
    const orderId = project.data!.order_id;
    const order = await service.from("orders").select("commercial_snapshot,total,deposit_amount").eq("id", orderId).single();
    expect(order.data).toEqual({ commercial_snapshot: args.p_commercial_snapshot, total: 99900, deposit_amount: 49950 });
    const altered = { ...args.p_commercial_snapshot, basePrice: 1 };
    expect((await service.from("orders").update({ commercial_snapshot: altered }).eq("id", orderId)).error?.message).toContain("immutable");
    expect((await service.rpc("confirm_base_invitation_request", { ...args, p_commercial_snapshot: altered })).error?.message).toContain("Commercial revision conflict");
    expect((await service.from("orders").select("commercial_snapshot").eq("id", orderId).single()).data?.commercial_snapshot).toEqual(args.p_commercial_snapshot);
    expect((await service.from("service_requests").select("catalog_design_id,requested_addons").eq("id", args.p_request_id).single()).data).toEqual({ catalog_design_id: "jardin-encantado", requested_addons: ["music"] });
    expect((await service.from("project_activity").select("id").eq("project_id", projectId).eq("event_type", "project_created_from_request")).data).toHaveLength(1);
    for (const client of [anonClient(), await plainUserClient()]) {
      expect((await client.rpc("confirm_base_invitation_request", args)).error).not.toBeNull();
      expect((await client.from("orders").select("commercial_snapshot").eq("id", orderId)).data ?? []).toEqual([]);
    }
  });
});
