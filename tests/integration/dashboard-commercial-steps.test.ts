import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, anonClient, plainUserClient, serviceClient } from "./helpers";
import { dashboardFixtures } from "../helpers/dashboard-fixtures";
import { getDashboardCommercialSteps } from "@/lib/actions/dashboard-commercial-steps";

let session: SupabaseClient;
const privileged = vi.fn(() => serviceClient());
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => session,
  createServiceRoleClient: () => privileged(),
}));
let fixture: Awaited<ReturnType<typeof dashboardFixtures>>;

beforeAll(async () => {
  session = await adminClient();
  const user = await session.auth.getUser();
  fixture = await dashboardFixtures(serviceClient(), user.data.user!.id);
});
afterAll(async () => { await fixture?.cleanup(); });

describe.sequential("dashboard financial read authorization and live evidence", () => {
  it("denies anonymous and authenticated non-admin sessions before service-role reads", async () => {
    for (const client of [anonClient(), await plainUserClient()]) {
      session = client;
      privileged.mockClear();
      expect((await getDashboardCommercialSteps(fixture.projectIds)).success).toBe(false);
      expect(privileged).not.toHaveBeenCalled();
    }
  });
  it("reads real order, payment, request, and access joins without issuing access or grants", async () => {
    session = await adminClient();
    const service = serviceClient();
    const before = await service.from("project_onboarding_access").select("id, revision, status").in("project_id", fixture.projectIds);
    const result = await getDashboardCommercialSteps(fixture.projectIds);
    expect(result.success, JSON.stringify(result)).toBe(true);
    if (!result.success) return;
    expect(result.data[fixture.unpaid.id]).toMatchObject({ destination: "pagos", reason: expect.stringContaining("30.000") });
    expect(result.data[fixture.activation.id]?.reason).toBe("Formulario pendiente de habilitar");
    expect(result.data[fixture.waiting.id]).toBeUndefined();
    expect(result.data[fixture.ready.id]).toBeUndefined();
    expect((await service.from("project_onboarding_access").select("id, revision, status").in("project_id", fixture.projectIds)).data).toEqual(before.data);
    expect((await service.from("project_entitlement_grants").select("entitlement").in("project_id", fixture.projectIds)).data).toEqual([]);
  });
});
