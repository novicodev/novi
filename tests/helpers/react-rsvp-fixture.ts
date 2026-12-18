import type { SupabaseClient } from "@supabase/supabase-js";
import { syntheticNoviOrder as buildOrderSnapshot } from "./commercial-fixtures";
import { hashOnboardingToken } from "../../src/lib/onboarding/access";
import { rosaFixtureInput } from "../../src/invitations/templates/rosa-ceremonial/v1/fixtures";
import { xvRomanticoFixtureInput } from "../../src/invitations/templates/xv-romantico/v1/fixtures";

/** Synthetic, called only after the local-stack guard in integration/E2E setup. */
export async function seedReactRsvpProject(service: SupabaseClient, actorId: string, design: "rosa-ceremonial" | "xv-romantico", internal = true, options: { seedAnswers?: boolean } = {}) {
  function checked<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
    if (result.error || !result.data) throw new Error(result.error?.message ?? "Missing fixture data");
    return result.data;
  }
  const source = design === "rosa-ceremonial" ? rosaFixtureInput() : xvRomanticoFixtureInput();
  const request = checked(await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`, idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "RSVP synthetic fixture", contact_channel: "email", contact_value: "rsvp@example.test", event_type: "xv", consent_at: new Date().toISOString(), source: "e2e", status: "qualified", catalog_design_id: design }).select("id,updated_at").single());
  const addons = internal ? ["novi-rsvp" as const] : [];
  const snapshot = buildOrderSnapshot({ eventName: source.event.name, catalogDesignId: design, confirmedAddonIds: addons, paymentMode: "full" });
  const confirmed = checked(await service.rpc("confirm_base_invitation_request", { p_request_id: request.id, p_event_name: source.event.name, p_catalog_design_id: design, p_total: snapshot.agreedTotal, p_deposit: snapshot.payment.amount, p_confirmed_addons: addons, p_expected_updated_at: request.updated_at, p_actor_user_id: actorId, p_commercial_snapshot: snapshot }));
  const projectId = confirmed.project_id as string;
  const eventId = confirmed.event_id as string;
  const project = checked(await service.from("projects").select("slug,order_id,customer_id").eq("id", projectId).single());
  checked(await service.from("project_payments").insert({ project_id: projectId, amount: snapshot.agreedTotal, payment_type: "deposit", method: "other", status: "confirmed", paid_at: new Date().toISOString(), source: "gateway", provider: "local-fixture", external_id: crypto.randomUUID() }).select("id").single());
  const order = checked(await service.from("orders").select("updated_at").eq("id", project.order_id).single());
  const onboardingToken = crypto.randomUUID().replaceAll("-", "").repeat(2);
  checked(await service.rpc("activate_paid_onboarding", { p_project_id: projectId, p_expected_updated_at: order.updated_at, p_token_hash: hashOnboardingToken(onboardingToken), p_actor_user_id: actorId }));
  if (options.seedAnswers !== false) checked(await service.from("events").update({ form_answers: source.correctedAnswers }).eq("id", eventId).select("id").single());
  const token = crypto.randomUUID().replaceAll("-", "");
  const guestName = `Familia sintética ${design}`;
  if (internal) checked(await service.from("guests").insert({ slug: project.slug, token, name: guestName, cupos: design === "rosa-ceremonial" ? 1 : 3, status: "pending", treatment: "fam" }).select("id").single());
  return { projectId, eventId, slug: project.slug as string, token, onboardingToken, guestName,
    async cleanup() {
      await service.from("guests").delete().eq("slug", project.slug);
      const assets = await service.from("project_assets").select("storage_path").eq("project_id", projectId);
      const paths = (assets.data ?? []).map((asset) => asset.storage_path);
      if (paths.length) await service.storage.from("project-assets").remove(paths);
      await service.from("project_onboarding_access").delete().eq("project_id", projectId);
      await service.from("service_requests").delete().eq("id", request.id);
      await service.from("events").delete().eq("id", eventId);
      await service.from("projects").delete().eq("id", projectId);
      await service.from("orders").delete().eq("id", project.order_id);
      await service.from("customers").delete().eq("id", project.customer_id);
    },
  };
}
