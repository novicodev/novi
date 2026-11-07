vi.mock("server-only", () => ({}));
import { execFileSync } from "node:child_process";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { serviceClient, anonClient, adminClient, plainUserClient, testEnv } from "./helpers";
import { hashOnboardingToken } from "@/lib/onboarding/access";
import { buildRequestQuote } from "@/lib/commercial/quote";

const { actor } = vi.hoisted(() => ({ actor: { id: "" } }));
vi.mock("@/lib/supabase/server", async () => {
  const { serviceClient } = await import("./helpers");
  return { createServiceRoleClient: serviceClient };
});
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate: async () => ({ authorized: true, data: { supabase: {}, user_id: actor.id } }) }));
import { submitServiceRequest } from "@/lib/actions/service-requests";
import { convertServiceRequest } from "@/lib/actions/project-onboarding-admin";

beforeAll(async () => {
  process.env.SERVICE_REQUEST_HMAC_SECRET = testEnv().SERVICE_REQUEST_HMAC_SECRET;
  actor.id = (await (await adminClient()).auth.getUser()).data.user!.id;
});

async function fixture(mode: "half" | "full", attribution: object | null = { utm_source: "meta", utm_campaign: "first" }, agreedTotal?: number) {
  const db = serviceClient();
  const quote = buildRequestQuote("cielo-floral", "cielo-luminoso", []);
  const input = { contactName: "Analytics fixture", contactChannel: "email", contactValue: `${crypto.randomUUID()}@novi.test`, eventType: "xv", consent: true, idempotencyKey: crypto.randomUUID(), familySlug: quote.design.id, variantSlug: quote.variant.id, reviewedQuote: quote, requestedAddons: [], attribution };
  const [first, retry] = await Promise.all([submitServiceRequest(input), submitServiceRequest(input)]);
  expect(first.success).toBe(true); expect(retry).toEqual(first);
  if (!first.success) throw new Error(first.code);
  const saved = await db.from("service_requests").select("id,attribution").eq("public_ref", first.data.reference).single();
  expect(saved.data!.attribution).toEqual(attribution);
  await submitServiceRequest({ ...input, attribution: { utm_campaign: "second" } });
  expect((await db.from("service_requests").select("attribution").eq("id", saved.data!.id).single()).data!.attribution).toEqual(attribution);
  expect((await db.from("commercial_analytics_events").select("id").eq("name", "SubmitRequest").eq("request_id", saved.data!.id)).data).toHaveLength(1);
  const qualified = await db.from("service_requests").update({ status: "qualified" }).eq("id", saved.data!.id).select("updated_at").single();
  const converted = await convertServiceRequest({ requestId: saved.data!.id, eventName: "Analytics fixture", catalogDesignId: quote.design.id, variantSlug: quote.variant.id, delivery: { destination: "astro" }, confirmedAddonIds: [], paymentMode: mode, agreedTotal, adjustmentReason: agreedTotal ? "Ajuste comercial de fixture" : undefined, expectedUpdatedAt: qualified.data!.updated_at });
  expect(converted, JSON.stringify(converted)).toMatchObject({ success: true });
  if (!converted.success) throw new Error(converted.error);
  const project = await db.from("projects").select("order_id").eq("id", converted.data.projectId).single();
  return { db, requestId: saved.data!.id, projectId: converted.data.projectId, orderId: project.data!.order_id, quote };
}

async function pay(projectId: string, amount: number) {
  const db = serviceClient();
  const operation = crypto.randomUUID();
  const path = `${projectId}/payment-receipts/${operation}.png`;
  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect((await db.storage.from("project-assets").upload(path, bytes, { contentType: "image/png" })).error).toBeNull();
  const result = await db.rpc("register_manual_project_payment", { p_project_id: projectId, p_operation_id: operation, p_payload_hash: hashOnboardingToken(operation), p_storage_path: path, p_filename: "receipt.png", p_mime_type: "image/png", p_byte_size: bytes.length, p_amount: amount, p_payment_type: "deposit", p_method: "nequi", p_paid_at: new Date().toISOString(), p_reference: null, p_notes: null, p_actor_user_id: actor.id }).single();
  expect(result.error).toBeNull();
  return (result.data as { payment_id: string }).payment_id;
}

describe("canonical payment/conversion evidence and atomic sink", () => {
  it("serializes partial payments, freezes collected value and survives corrections/replays", async () => {
    const f = await fixture("half");
    const revision = (await f.db.from("orders").select("updated_at").eq("id", f.orderId).single()).data!.updated_at;
    const firstPayment = await pay(f.projectId, 10000);
    expect((await f.db.from("commercial_analytics_events").select("id").eq("order_id", f.orderId).eq("name", "OrderConverted")).data).toEqual([]);
    await Promise.all([pay(f.projectId, 10000), pay(f.projectId, 10000)]);
    const first = await f.db.from("commercial_analytics_events").select("id,payload,request_id").eq("order_id", f.orderId).eq("name", "OrderConverted").single();
    expect(first.error).toBeNull();
    expect(first.data).toMatchObject({ request_id: f.requestId, payload: { criterion: "agreed-payment-v1", threshold: 29950, order_total: 59900, quoted_total: 59900, amount_paid: 30000, conversion_value: 30000, currency: "COP" } });
    expect((await f.db.from("orders").select("updated_at").eq("id", f.orderId).single()).data!.updated_at).toBe(revision);
    expect((await f.db.from("commercial_analytics_events").update({ payload: { conversion_value: 1 } }).eq("id", first.data!.id)).error).not.toBeNull();
    const source = await f.db.from("orders").select("analytics_conversion").eq("id", f.orderId).single();
    expect((await f.db.from("orders").update({ analytics_conversion: {} }).eq("id", f.orderId)).error).toBeNull();
    expect((await f.db.from("orders").select("analytics_conversion").eq("id", f.orderId).single()).data).toEqual(source.data);
    const correction = await f.db.rpc("update_manual_project_payment", { p_project_id: f.projectId, p_payment_id: firstPayment, p_expected_revision: 0, p_amount: 1, p_payment_type: "deposit", p_method: "nequi", p_status: "refunded", p_paid_at: new Date().toISOString(), p_reference: null, p_notes: null, p_correction_reason: "Analytics fixture refund", p_actor_user_id: actor.id });
    expect(correction.error).toBeNull();
    await pay(f.projectId, 20000);
    const retries = await Promise.all([f.db.rpc("reconcile_commercial_analytics", { p_order_id: f.orderId }), f.db.rpc("reconcile_commercial_analytics", { p_order_id: f.orderId })]);
    for (const result of retries) expect(result.error).toBeNull();
    expect((await f.db.from("commercial_analytics_events").select("id,payload,request_id").eq("order_id", f.orderId).eq("name", "OrderConverted")).data).toEqual([first.data]);
    const payments = await f.db.from("commercial_analytics_events").select("payment_id,payload").eq("order_id", f.orderId).eq("name", "PaymentConfirmed");
    expect(payments.data).toHaveLength(4);
    expect(payments.data!.find((p) => p.payment_id === firstPayment)!.payload.payment_amount).toBe(10000);
  });
  it("keeps canonical evidence when the sink fails and recovers exactly once", async () => {
    const f = await fixture("full");
    const status = JSON.parse(execFileSync("supabase", ["status", "--output", "json", ...(process.env.NOVI_TEST_SUPABASE_WORKDIR ? ["--workdir", process.env.NOVI_TEST_SUPABASE_WORKDIR] : [])], { encoding: "utf8", stdio: "pipe" }));
    expect(status.API_URL).toBe(testEnv().SUPABASE_URL);
    expect(new URL(status.DB_URL).hostname).toBe("127.0.0.1");
    // Rollback removes the fixture write and temporary failure trigger. This never
    // alters shared grants, production, or a persistent provider configuration.
    const sql = `begin;
      create function pg_temp.reject_analytics() returns trigger language plpgsql as $$ begin raise exception 'fixture sink unavailable'; end $$;
      create trigger fixture_sink_failure before insert on public.commercial_analytics_events for each row execute function pg_temp.reject_analytics();
      set local role service_role;
      insert into public.project_payments(project_id,amount,status,payment_type,method,source,provider,external_id,paid_at)
        values('${f.projectId}',59900,'confirmed','full','other','gateway','test-fixture',gen_random_uuid()::text,now());
      do $$ begin
        if not exists(select 1 from public.orders where id='${f.orderId}' and analytics_conversion->>'conversion_value'='59900') then raise exception 'Missing source conversion'; end if;
        if exists(select 1 from public.commercial_analytics_events where order_id='${f.orderId}') then raise exception 'Sink did not fail'; end if;
      end $$;
      reset role;
      drop trigger fixture_sink_failure on public.commercial_analytics_events;
      set local role service_role;
      select public.reconcile_commercial_analytics('${f.orderId}',null);
      select public.reconcile_commercial_analytics('${f.orderId}',null);
      do $$ begin
        if (select count(*) from public.commercial_analytics_events where order_id='${f.orderId}' and name='OrderConverted')<>1 then raise exception 'Conversion deduplication failed'; end if;
        if (select count(*) from public.commercial_analytics_events where order_id='${f.orderId}' and name='PaymentConfirmed')<>1 then raise exception 'Payment recovery failed'; end if;
      end $$;
      rollback;`;
    execFileSync("psql", [status.DB_URL, "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8", stdio: "pipe", timeout: 30000 });
  });
  it("isolates two campaigns and distinguishes quoted, contracted and collected money", async () => {
    const first = await fixture("full", { utm_campaign: "first" }, 10000);
    const second = await fixture("full", { utm_campaign: "second" }, 20000);
    await pay(first.projectId, 10000); await pay(second.projectId, 20000);
    for (const [f, campaign, amount] of [[first, "first", 10000], [second, "second", 20000]] as const) {
      const event = await f.db.from("commercial_analytics_events").select("id,request_id,payload").eq("order_id", f.orderId).eq("name", "OrderConverted").single();
      expect(event.data).toMatchObject({ request_id: f.requestId, payload: { quoted_total: 59900, order_total: amount, conversion_value: amount } });
      const request = await f.db.from("service_requests").select("attribution").eq("id", event.data!.request_id).single();
      expect(request.data!.attribution).toEqual({ utm_campaign: campaign });
      const owner = await f.db.from("orders").select("analytics_conversion").eq("id", f.orderId).single();
      expect(event.data!.id).toBe(owner.data!.analytics_conversion.event_id);
    }
  });
  it("full payment policy waits for total; absent attribution stays null", async () => {
    const f = await fixture("full", null);
    await pay(f.projectId, 30000);
    expect((await f.db.from("orders").select("analytics_conversion").eq("id", f.orderId).single()).data!.analytics_conversion).toBeNull();
    await pay(f.projectId, 29900);
    expect((await f.db.from("orders").select("analytics_conversion").eq("id", f.orderId).single()).data!.analytics_conversion.conversion_value).toBe(59900);
    for (const client of [anonClient(), await plainUserClient(), await adminClient()]) {
      const read = await client.from("commercial_analytics_events").select("*");
      expect(read.error).not.toBeNull();
      expect((await client.rpc("reconcile_commercial_analytics")).error).not.toBeNull();
    }
  });
});

vi.mock("@/lib/analytics/capi-immediate", () => ({ scheduleCapiEvent: vi.fn() }));
