import { describe, expect, it } from "vitest";
import { anonClient, plainUserClient, serviceClient } from "./helpers";

describe("private project onboarding security contract", () => {
  it("keeps access rows and checkpoint RPCs unreachable from anon/plain users", async () => {
    const clients = [anonClient(), await plainUserClient()];
    for (const client of clients) {
      const read = await client.from("project_onboarding_access").select("id");
      expect(read.error === null ? read.data : []).toEqual([]);
      const checkpoint = await client.rpc("save_project_onboarding_checkpoint", {
        p_access_id: crypto.randomUUID(),
        p_expected_revision: 0,
        p_current_step: "event",
        p_event_id: crypto.randomUUID(),
        p_event_state: null,
        p_brief_content: null,
      } as never);
      expect(checkpoint.error?.message ?? "").toMatch(/permission|not found|denied/i);
      const versionedCheckpoint = await client.rpc("save_project_onboarding_checkpoint_v2", {
        p_access_id: crypto.randomUUID(),
        p_expected_revision: 0,
        p_current_step: "event",
        p_event_id: crypto.randomUUID(),
        p_event_state: null,
        p_brief_content: null,
        p_brief_definition_id: "brief-v3",
        p_brief_definition_version: 3,
      } as never);
      expect(versionedCheckpoint.error?.message ?? "").toMatch(/permission|not found|denied/i);
    }
  });

  it("exposes service_request.project_id and accepts the converted status", async () => {
    const service = serviceClient();
    const hash = crypto.randomUUID().replace(/-/g, "").padEnd(64, "0").slice(0, 64);
    const { data, error } = await service.from("service_requests").insert({
      public_ref: `sol-${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`,
      idempotency_hash: hash,
      status: "converted",
      contact_name: "Cliente convertido",
      contact_channel: "email",
      contact_value: "converted@example.com",
      event_type: "otro",
      consent_at: new Date().toISOString(),
      source: "integration",
    }).select("id, status, project_id").single();
    expect(error).toBeNull();
    expect(data).toMatchObject({ status: "converted", project_id: null });
    await service.from("service_requests").delete().eq("id", data!.id);
  });
});
