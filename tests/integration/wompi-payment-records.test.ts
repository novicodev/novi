import { beforeAll, describe, expect, it } from "vitest";
import { hashOnboardingToken } from "@/lib/onboarding/access";
import { syntheticAstroOrder } from "../helpers/commercial-fixtures";
import { adminClient, anonClient, plainUserClient, serviceClient } from "./helpers";

const db = serviceClient();
let actor: string;
beforeAll(async () => {
  const users = await db.auth.admin.listUsers({ perPage: 1000 });
  actor = users.data.users.find((user) => user.app_metadata.role === "admin")!.id;
});

const newHash = () => hashOnboardingToken(crypto.randomUUID());
const newReference = () => `novi-${crypto.randomUUID().replaceAll("-", "")}`;

/** A confirmed order, as the admin leaves it: 100.000 in total, `deposit` to start. */
async function order(deposit = 100_000) {
  const request = await db.from("service_requests").insert({
    public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`, idempotency_hash: newHash(),
    contact_name: "Wompi fixture", contact_channel: "email", contact_value: "wompi@novi.test", event_type: "xv",
    consent_at: new Date().toISOString(), source: "integration", status: "qualified", catalog_design_id: "cielo-floral",
  }).select("id,updated_at").single();
  expect(request.error).toBeNull();
  const confirmed = await db.rpc("confirm_base_invitation_request", {
    p_request_id: request.data!.id, p_event_name: "XV Wompi", p_catalog_design_id: "cielo-floral",
    p_total: 100_000, p_deposit: deposit, p_confirmed_addons: [], p_expected_updated_at: request.data!.updated_at, p_actor_user_id: actor,
    p_commercial_snapshot: syntheticAstroOrder({ eventName: "XV Wompi", catalogDesignId: "cielo-floral", confirmedAddonIds: [],
      agreedTotal: 100_000, adjustmentReason: "Fixture comercial", paymentMode: deposit === 100_000 ? "full" : "custom", customDeposit: deposit }),
  });
  expect(confirmed.error).toBeNull();
  const projectId = confirmed.data.project_id as string;
  const project = await db.from("projects").select("order_id").eq("id", projectId).single();
  return { projectId, orderId: project.data!.order_id as string };
}

async function link(projectId: string, expected = 0) {
  const hash = newHash();
  const issued = await db.rpc("issue_payment_link", { p_project_id: projectId, p_expected_version: expected, p_token_hash: hash, p_actor_user_id: actor });
  expect(issued.error).toBeNull();
  expect(issued.data).toBe(expected + 1);
  return hash;
}
const start = (hash: string, reference = newReference()) =>
  db.rpc("start_payment_attempt", { p_token_hash: hash, p_provider: "wompi", p_environment: "sandbox", p_reference: reference });
const report = (reference: string, id: string, status: string, cents = 10_000_000, over: Record<string, unknown> = {}) =>
  db.rpc("record_gateway_transaction", { p_provider: "wompi", p_environment: "sandbox", p_reference: reference, p_external_id: id, p_status: status,
    p_amount_in_cents: cents, p_currency: "COP", p_method: "pse", p_occurred_at: new Date().toISOString(), ...over });
const payments = async (projectId: string) =>
  (await db.from("project_payments").select("id,amount,status,payment_type,method,source,provider,external_id,revision").eq("project_id", projectId).order("created_at")).data!;
const attempt = async (reference: string) =>
  (await db.from("project_payment_attempts").select("status,external_id,payment_id,amount,payment_type").eq("reference", reference).single()).data!;
const ready = async (projectId: string) => (await db.rpc("onboarding_commercial_ready", { p_project_id: projectId })).data;

async function ongoing(deposit = 100_000) {
  const { projectId, orderId } = await order(deposit);
  const hash = await link(projectId);
  const reference = newReference();
  const started = await start(hash, reference);
  expect(started.error).toBeNull();
  return { projectId, orderId, hash, reference, started: started.data, id: `tx-${crypto.randomUUID()}` };
}

describe("Wompi payment records", () => {
  it("keeps the version of the terms that the client accepted", async () => {
    const { reference } = await ongoing();
    const accept = (terms_version: string) => db.from("project_payment_attempts").update({ terms_version }).eq("reference", reference).select("terms_version");
    expect((await accept("1:2027-01-31")).data).toEqual([{ terms_version: "1:2027-01-31" }]);
    expect((await accept("")).error).not.toBeNull();
  });
  it("is closed to every browser role, the administrator included", async () => {
    const { projectId, hash } = await ongoing();
    for (const client of [anonClient(), await plainUserClient(), await adminClient()]) {
      expect((await client.from("project_payment_links").select("project_id")).error).not.toBeNull();
      expect((await client.from("project_payment_attempts").select("id")).error).not.toBeNull();
      expect((await client.rpc("start_payment_attempt", { p_token_hash: hash, p_provider: "wompi", p_environment: "sandbox", p_reference: newReference() })).error).not.toBeNull();
      expect((await client.rpc("project_payment_due", { p_project_id: projectId })).error).not.toBeNull();
      expect((await client.rpc("record_gateway_transaction", { p_provider: "wompi", p_environment: "sandbox", p_reference: "novi-x", p_external_id: "12345",
        p_status: "APPROVED", p_amount_in_cents: 1, p_currency: "COP", p_method: "pse", p_occurred_at: new Date().toISOString() })).error).not.toBeNull();
    }
  });

  it("takes the amount from the order: full, or the deposit and then the balance", async () => {
    expect((await ongoing()).started).toMatchObject({ amount: 100_000, payment_type: "full" });
    const half = await ongoing(40_000);
    expect(half.started).toMatchObject({ amount: 40_000, payment_type: "deposit" });
    expect((await report(half.reference, half.id, "APPROVED", 4_000_000)).data.outcome).toBe("recorded");
    expect(await ready(half.projectId)).toBe(true);
    const balance = newReference();
    expect((await start(half.hash, balance)).data).toMatchObject({ amount: 60_000, payment_type: "balance" });
    expect((await report(balance, `${half.id}-b`, "APPROVED", 6_000_000)).data.outcome).toBe("recorded");
    expect((await start(half.hash)).error?.message).toContain("Nothing to pay");
  });

  it("records an approval once, however many times and however simultaneously it is reported", async () => {
    const f = await ongoing();
    const outcomes = (await Promise.all([1, 2, 3, 4].map(() => report(f.reference, f.id, "APPROVED")))).map((r) => r.data.outcome).sort();
    expect(outcomes).toEqual(["recorded", "unchanged", "unchanged", "unchanged"]);
    expect(await payments(f.projectId)).toEqual([expect.objectContaining({ amount: 100_000, status: "confirmed", payment_type: "full", method: "pse",
      source: "gateway", provider: "wompi", external_id: f.id })]);
    expect(await attempt(f.reference)).toMatchObject({ status: "approved", external_id: f.id });
    const activity = await db.from("project_activity").select("actor_kind,actor_user_id").eq("project_id", f.projectId).eq("event_type", "payment_registered");
    expect(activity.data).toEqual([{ actor_kind: "system", actor_user_id: null }]);
  });

  it("does not let a late notice undo an approval", async () => {
    const f = await ongoing();
    await report(f.reference, f.id, "PENDING");
    await report(f.reference, f.id, "APPROVED");
    for (const late of ["PENDING", "DECLINED", "ERROR"]) expect((await report(f.reference, f.id, late)).data.outcome).toBe("unchanged");
    expect(await attempt(f.reference)).toMatchObject({ status: "approved" });
    expect(await ready(f.projectId)).toBe(true);
  });

  it("records no money for pending, declined or failed transactions, and lets the client try again", async () => {
    const f = await ongoing();
    expect((await report(f.reference, f.id, "PENDING")).data.outcome).toBe("updated");
    expect((await start(f.hash)).error?.message).toContain("Payment in progress");
    expect((await report(f.reference, f.id, "DECLINED")).data.outcome).toBe("updated");
    expect((await report(f.reference, f.id, "PENDING")).data.outcome).toBe("unchanged");
    expect(await payments(f.projectId)).toEqual([]);
    expect((await start(f.hash)).error).toBeNull();
    expect(await ready(f.projectId)).toBe(false);
  });

  it("sends a different amount or currency to review, without counting it", async () => {
    for (const [cents, currency] of [[9_999_999, "COP"], [10_000_000, "USD"]] as const) {
      const f = await ongoing();
      expect((await report(f.reference, f.id, "APPROVED", cents, { p_currency: currency })).data.outcome).toBe("review");
      expect((await report(f.reference, f.id, "APPROVED", cents, { p_currency: currency })).data.outcome).toBe("unchanged");
      expect(await payments(f.projectId)).toEqual([]);
      expect(await ready(f.projectId)).toBe(false);
      expect((await start(f.hash)).error?.message).toContain("Payment under review");
      // Resolved by the operator with a new link.
      expect((await start(await link(f.projectId, 1))).error).toBeNull();
    }
  });

  it("stops counting a voided payment, also when the void arrives first", async () => {
    const f = await ongoing();
    await report(f.reference, f.id, "APPROVED");
    expect((await report(f.reference, f.id, "VOIDED")).data.outcome).toBe("voided");
    expect((await report(f.reference, f.id, "APPROVED")).data.outcome).toBe("unchanged");
    expect(await payments(f.projectId)).toEqual([expect.objectContaining({ status: "refunded", revision: 1 })]);
    expect(await ready(f.projectId)).toBe(false);
    const early = await ongoing();
    await report(early.reference, early.id, "VOIDED");
    expect((await report(early.reference, early.id, "APPROVED")).data.outcome).toBe("unchanged");
    expect(await payments(early.projectId)).toEqual([]);
  });

  it("keeps both payments when the client pays twice", async () => {
    const f = await ongoing();
    const second = newReference();
    expect((await start(f.hash, second)).error).toBeNull();
    await report(f.reference, f.id, "APPROVED");
    await report(second, `${f.id}-2`, "APPROVED");
    expect((await payments(f.projectId)).map((row) => row.status)).toEqual(["confirmed", "confirmed"]);
  });

  it("ignores an unknown reference and a transaction of the other environment", async () => {
    const f = await ongoing();
    expect((await report(newReference(), f.id, "APPROVED")).data).toEqual({ outcome: "unknown" });
    expect((await report(f.reference, f.id, "APPROVED", 10_000_000, { p_environment: "production" })).data).toEqual({ outcome: "unknown" });
    expect(await payments(f.projectId)).toEqual([]);
  });

  it("replaces a link: the old one stops working and a stale screen cannot replace it again", async () => {
    const f = await ongoing();
    const fresh = await link(f.projectId, 1);
    expect((await start(f.hash)).error?.message).toContain("Payment link not found");
    expect((await start(fresh)).error).toBeNull();
    const stale = await db.rpc("issue_payment_link", { p_project_id: f.projectId, p_expected_version: 1, p_token_hash: newHash(), p_actor_user_id: actor });
    expect(stale.error?.message).toContain("Payment link changed");
    const outsider = await db.rpc("issue_payment_link", { p_project_id: f.projectId, p_expected_version: 2, p_token_hash: newHash(), p_actor_user_id: crypto.randomUUID() });
    expect(outsider.error?.message).toContain("Admin required");
  });

  it("does not charge a cancelled order, but still records money already on its way", async () => {
    const f = await ongoing();
    expect((await db.from("orders").update({ status: "cancelled" }).eq("id", f.orderId)).error).toBeNull();
    expect((await start(f.hash)).error?.message).toContain("Nothing to pay");
    expect((await report(f.reference, f.id, "APPROVED")).data.outcome).toBe("recorded");
    expect(await ready(f.projectId)).toBe(false);
  });

  it("marks a refund made in the gateway panel, with its reason and only once", async () => {
    const f = await ongoing();
    await report(f.reference, f.id, "APPROVED");
    const [payment] = await payments(f.projectId);
    const refund = (reason: string, revision = 0) => db.rpc("mark_gateway_payment_refunded", { p_project_id: f.projectId, p_payment_id: payment.id,
      p_expected_revision: revision, p_reason: reason, p_actor_user_id: actor });
    expect((await refund("corto")).error).not.toBeNull();
    expect((await refund("El cliente canceló su fiesta.")).data).toBe(1);
    expect((await refund("El cliente canceló su fiesta.")).error?.message).toContain("Payment changed");
    expect((await payments(f.projectId))[0]).toMatchObject({ status: "refunded", amount: 100_000 });
    expect(await ready(f.projectId)).toBe(false);
  });
});

describe("opening the form after a Wompi payment", () => {
  const open = async (projectId: string) => (await db.rpc("open_onboarding_after_gateway_payment", { p_project_id: projectId })).data;
  const access = async (projectId: string) => (await db.from("project_onboarding_access").select("token_hash,status,issued_by").eq("project_id", projectId)).data;

  it("opens it once with the client's own link, only when the agreed amount is covered", async () => {
    const f = await ongoing(40_000);
    expect(await open(f.projectId)).toMatchObject({ opened: false });
    await report(f.reference, f.id, "APPROVED", 4_000_000);
    const results = await Promise.all([open(f.projectId), open(f.projectId), open(f.projectId)]);
    expect(results.filter((result) => result.opened)).toHaveLength(1);
    expect(await access(f.projectId)).toEqual([{ token_hash: f.hash, status: "active", issued_by: actor }]);
    expect((await db.from("orders").select("status").eq("id", f.orderId).single()).data?.status).toBe("deposit_paid");
  });

  it("leaves manual payments, cancelled orders and mismatched amounts to the administrator", async () => {
    const manual = await order();
    await link(manual.projectId);
    expect((await db.from("project_payments").insert({ project_id: manual.projectId, amount: 100_000, payment_type: "full", method: "other", status: "confirmed",
      paid_at: new Date().toISOString(), source: "gateway", provider: "local-fixture", external_id: crypto.randomUUID() })).error).toBeNull();
    expect(await open(manual.projectId)).toEqual({ opened: false, reason: "no_gateway_payment" });
    const cancelled = await ongoing();
    await db.from("orders").update({ status: "cancelled" }).eq("id", cancelled.orderId);
    await report(cancelled.reference, cancelled.id, "APPROVED");
    expect(await open(cancelled.projectId)).toEqual({ opened: false, reason: "not_ready" });
    const mismatched = await ongoing();
    await report(mismatched.reference, mismatched.id, "APPROVED", 100);
    expect(await open(mismatched.projectId)).toMatchObject({ opened: false });
    for (const { projectId } of [manual, cancelled, mismatched]) expect(await access(projectId)).toEqual([]);
  });

  it("keeps a form that the administrator already enabled with another link", async () => {
    const f = await ongoing();
    await report(f.reference, f.id, "APPROVED");
    const other = newHash();
    const revision = (await db.from("orders").select("updated_at").eq("id", f.orderId).single()).data!.updated_at;
    expect((await db.rpc("activate_paid_onboarding", { p_project_id: f.projectId, p_expected_updated_at: revision, p_token_hash: other, p_actor_user_id: actor, p_exception_reason: null })).error).toBeNull();
    expect(await open(f.projectId)).toEqual({ opened: false, reason: "exists" });
    expect(await access(f.projectId)).toEqual([expect.objectContaining({ token_hash: other })]);
    for (const client of [anonClient(), await adminClient()]) expect((await client.rpc("open_onboarding_after_gateway_payment", { p_project_id: f.projectId })).error).not.toBeNull();
  });
});
