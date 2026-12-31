import "server-only";
import { z } from "zod";
import { hashOnboardingToken } from "@/lib/onboarding/access";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { wompiConfig } from "./wompi/config";
import { openFormAfterPayment } from "./wompi/openForm";
import { syncWompiTransaction } from "./wompi/sync";

export const PaymentTokenSchema = z.string().min(32).max(256);

/** Per link and per server instance, like the private form. */
const LIMIT = 30;
const WINDOW_MS = 60_000;
const buckets = new Map<string, { count: number; start: number }>();
export function consumePaymentRateLimit(hash: string, now = Date.now()): boolean {
  if (buckets.size > 5_000) buckets.clear();
  const bucket = buckets.get(hash);
  if (!bucket || now - bucket.start >= WINDOW_MS) { buckets.set(hash, { count: 1, start: now }); return true; }
  bucket.count += 1;
  return bucket.count <= LIMIT;
}

export type AttemptStatus = "created" | "pending" | "approved" | "declined" | "voided" | "error" | "review";

export interface PublicPayment {
  eventName: string;
  design: { name: string; thumbnail?: string; alt?: string } | null;
  lines: { label: string; amount: number }[];
  total: number;
  paid: number;
  due: number;
  paymentType: "deposit" | "balance" | "full";
  /** What to tell the client about their last visit to Wompi. */
  notice: "none" | "checking" | "slow" | "declined" | "review";
  /** `none`: not paid yet. `sent`: enabled by hand, so its link is another one. */
  form: "none" | "open" | "completed" | "sent";
}

const SnapshotSchema = z.object({
  design: z.object({ id: z.string(), name: z.string() }),
  base: z.object({ name: z.string(), price: z.number() }),
  addons: z.array(z.object({ name: z.string(), price: z.number() })),
}).partial();
const DueSchema = z.object({
  payable: z.boolean(), total: z.coerce.number(), threshold: z.coerce.number(), paid: z.coerce.number(), amount: z.coerce.number(),
  payment_type: z.enum(["deposit", "balance", "full"]),
});

/** After this, a bank that has not answered should not keep the client waiting. */
export const PENDING_BLOCK_MS = 30 * 60_000;

export function paymentNotice(last: { status: AttemptStatus; createdAt: string } | null, now = Date.now()): PublicPayment["notice"] {
  if (!last) return "none";
  if (last.status === "pending") return now - Date.parse(last.createdAt) < PENDING_BLOCK_MS ? "checking" : "slow";
  if (last.status === "declined" || last.status === "error") return "declined";
  return last.status === "review" ? "review" : "none";
}

export type PublicPaymentResult =
  | { state: "unavailable" }
  /** The return from Wompi was recorded: show the clean address. */
  | { state: "settled" }
  | { state: "ready"; payment: PublicPayment };

export async function loadPublicPayment(token: string, transactionId?: string): Promise<PublicPaymentResult> {
  const config = wompiConfig();
  if (!config || !PaymentTokenSchema.safeParse(token).success) return { state: "unavailable" };
  const hash = hashOnboardingToken(token);
  if (!consumePaymentRateLimit(hash)) return { state: "unavailable" };
  const db = createServiceRoleClient();
  const link = await db.from("project_payment_links").select("project_id, version").eq("token_hash", hash).maybeSingle();
  if (link.error || !link.data) return { state: "unavailable" };
  const { project_id: projectId, version } = link.data as { project_id: string; version: number };

  const readAttempt = () => db.from("project_payment_attempts").select("status, external_id, created_at")
    .eq("project_id", projectId).eq("link_version", version).neq("status", "voided")
    .order("updated_at", { ascending: false }).limit(1).maybeSingle();
  let attempt = await readAttempt();
  let unanswered = false;
  if (transactionId) {
    const synced = await syncWompiTransaction(db, config, transactionId, { projectId });
    if (synced.ok || synced.reason === "other_project" || synced.reason === "not_found") return { state: "settled" };
    unanswered = true;
  } else if (attempt.data?.status === "pending" && attempt.data.external_id) {
    const synced = await syncWompiTransaction(db, config, attempt.data.external_id, { projectId });
    if (synced.ok && synced.outcome !== "unchanged") attempt = await readAttempt();
  }

  const [due, project, event] = await Promise.all([
    db.rpc("project_payment_due", { p_project_id: projectId }).maybeSingle(),
    db.from("projects").select("orders(commercial_snapshot)").eq("id", projectId).maybeSingle(),
    db.from("events").select("name").eq("project_id", projectId).maybeSingle(),
  ]);
  const owed = DueSchema.safeParse(due.data);
  if (attempt.error || due.error || !owed.success || !owed.data.payable) return { state: "unavailable" };
  let form: PublicPayment["form"] = "none";
  if (owed.data.paid >= owed.data.threshold) {
    const readAccess = () => db.from("project_onboarding_access").select("token_hash, status").eq("project_id", projectId).maybeSingle();
    let access = await readAccess();
    // The notice normally opens it; this covers one that failed halfway.
    if (!access.error && !access.data && await openFormAfterPayment(db, projectId)) access = await readAccess();
    const own = access.data?.token_hash === hash && access.data.status !== "revoked";
    form = own ? (access.data!.status === "completed" ? "completed" : "open") : "sent";
  }
  const orders = project.data?.orders as { commercial_snapshot: unknown } | { commercial_snapshot: unknown }[] | null | undefined;
  const snapshot = SnapshotSchema.safeParse((Array.isArray(orders) ? orders[0] : orders)?.commercial_snapshot ?? {});
  const agreed = snapshot.success ? snapshot.data : {};
  const lines = agreed.base ? [agreed.base, ...(agreed.addons ?? [])].map(({ name, price }) => ({ label: name, amount: price })) : [];
  const difference = owed.data.total - lines.reduce((sum, line) => sum + line.amount, 0);
  if (lines.length && difference !== 0) lines.push({ label: difference < 0 ? "Descuento acordado" : "Ajuste acordado", amount: difference });
  const family = agreed.design ? getPortfolioFamily(agreed.design.id) : undefined;
  return { state: "ready", payment: {
    eventName: event.data?.name ?? "",
    design: agreed.design ? { name: agreed.design.name, thumbnail: family?.thumbnail, alt: family?.alt } : null,
    lines, total: owed.data.total, paid: owed.data.paid, due: owed.data.amount, paymentType: owed.data.payment_type,
    notice: unanswered ? "checking" : paymentNotice(attempt.data ? { status: attempt.data.status as AttemptStatus, createdAt: attempt.data.created_at } : null),
    form,
  } };
}

/** Before paying, the private link leads here. False while Wompi is off. */
export async function hasPaymentLink(token: string): Promise<boolean> {
  if (!wompiConfig() || !PaymentTokenSchema.safeParse(token).success) return false;
  const { data, error } = await createServiceRoleClient().from("project_payment_links").select("project_id")
    .eq("token_hash", hashOnboardingToken(token)).maybeSingle();
  return !error && !!data;
}
