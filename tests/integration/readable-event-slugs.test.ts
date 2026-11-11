import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminClient, anonClient, plainUserClient, serviceClient } from "./helpers";
import { syntheticNoviOrder as buildOrderSnapshot } from "../helpers/commercial-fixtures";
import { hashOnboardingToken } from "@/lib/onboarding/access";
import { BLOCKED_SLUGS, SLUG_REGEX, suggestEventSlug, validateSlug } from "@/lib/slug";

const service = serviceClient();
const requests: string[] = [];
const projects: string[] = [];
const legacyEvents: string[] = [];
const organizerUsers: string[] = [];
const standaloneSlugs: string[] = [];
const tag = crypto.randomUUID().slice(0, 8);
let actorId: string;
beforeAll(async () => { actorId = (await (await adminClient()).auth.getUser()).data.user!.id; });
afterAll(async () => {
  await service.from("guests").delete().in("slug", standaloneSlugs);
  for (const userId of organizerUsers) await service.auth.admin.deleteUser(userId);
  const rows = await service.from("projects").select("order_id,customer_id").in("id", projects);
  await service.from("service_requests").delete().in("id", requests);
  await service.from("projects").delete().in("id", projects);
  await service.from("events").delete().in("id", legacyEvents);
  await service.from("orders").delete().in("id", (rows.data ?? []).map((row) => row.order_id));
  await service.from("customers").delete().in("id", (rows.data ?? []).map((row) => row.customer_id));
});
async function args(name: string, slug?: string) {
  const request = await service.from("service_requests").insert({
    public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
    idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "Contacto distinto del evento",
    contact_channel: "email", contact_value: "slugs@novi.test", event_type: "boda",
    consent_at: new Date().toISOString(), source: "integration", status: "qualified",
    catalog_design_id: "rosa-ceremonial",
  }).select("id,updated_at").single();
  expect(request.error).toBeNull();
  requests.push(request.data!.id);
  const snapshot = buildOrderSnapshot({ eventName: name, catalogDesignId: "rosa-ceremonial", confirmedAddonIds: [] });
  return { p_request_id: request.data!.id, p_event_name: name, p_catalog_design_id: "rosa-ceremonial",
    p_total: snapshot.agreedTotal, p_deposit: snapshot.payment.amount, p_confirmed_addons: [],
    p_commercial_snapshot: snapshot, p_expected_updated_at: request.data!.updated_at, p_actor_user_id: actorId,
    ...(slug !== undefined ? { p_slug: slug } : {}),
  };
}
async function confirm(input: Awaited<ReturnType<typeof args>> & { p_event_state?: Record<string, unknown> }) {
  const result = await service.rpc("confirm_base_invitation_request", input);
  expect(result.error).toBeNull();
  projects.push(result.data.project_id);
  return result.data;
}

describe("readable invitation slugs allocated on new conversion", () => {
  it("uses the confirmed name, handles concurrent duplicates and preserves retries", async () => {
    const name = `Boda de Miléidy ${tag}`;
    const firstArgs = await args(name);
    const secondArgs = await args(name);
    const converted = await Promise.all([confirm(firstArgs), confirm(secondArgs)]);
    const base = suggestEventSlug(name);
    expect(converted.map((row) => row.slug).sort()).toEqual([base, `${base}-2`].sort());
    const third = await confirm(await args(name));
    expect(third.slug).toBe(`${base}-3`);
    const retry = await service.rpc("confirm_base_invitation_request", firstArgs);
    expect(retry.error).toBeNull();
    expect(retry.data).toMatchObject({ project_id: converted[0].project_id, slug: converted[0].slug, existing: true });
    const event = await service.from("events").select("slug,name").eq("project_id", converted[0].project_id).single();
    expect(event.data).toEqual({ slug: converted[0].slug, name });
  });

  it("honors an edited slug and synchronizes the invitation config after a collision", async () => {
    const slug = `celebracion-${tag}`;
    const old = await service.from("events").insert({ slug, name: "Evento existente", type: "event" }).select("id").single();
    expect(old.error).toBeNull(); legacyEvents.push(old.data!.id);
    const input = await args("Celebración nueva", slug);
    const converted = await confirm({ ...input, p_event_state: { invitation_config: { event: { name: "Celebración nueva", slug: "valor-provisional" }, preserved: true } } });
    expect(converted.slug).toBe(`${slug}-2`);
    const event = await service.from("events").select("slug,invitation_config").eq("project_id", converted.project_id).single();
    expect(event.data).toEqual({ slug: converted.slug, invitation_config: { event: { name: "Celebración nueva", slug: converted.slug }, preserved: true } });
    expect((await service.from("events").select("slug").eq("id", old.data!.id).single()).data?.slug).toBe(slug);
  });

  it("does not capture an independent organizer's guest list", async () => {
    const slug = `independiente-${tag}`;
    const user = await service.auth.admin.createUser({ email: `organizer-${tag}@novi.test`, password: crypto.randomUUID(), email_confirm: true });
    expect(user.error).toBeNull(); organizerUsers.push(user.data.user!.id);
    expect((await service.from("organizer_accounts").insert({ slug, user_id: user.data.user!.id })).error).toBeNull();
    standaloneSlugs.push(slug);
    expect((await service.from("guests").insert({ slug, name: "Invitado independiente", token: crypto.randomUUID().replaceAll("-", "") })).error).toBeNull();
    const converted = await confirm(await args("Otro evento", slug));
    expect(converted.slug).toBe(`${slug}-2`);
    expect((await service.from("guests").select("slug").eq("slug", slug)).data).toEqual([{ slug }]);
    expect((await service.rpc("guest_management_allowed", { p_slug: slug })).data).toBe(true);
  });

  it("keeps suffixed slugs within 60 characters without trailing or doubled hyphens", async () => {
    const slug = `${tag}-${"a".repeat(48)}-bc`;
    expect(slug).toHaveLength(60);
    const first = await confirm(await args("Nombre largo", slug));
    const second = await confirm(await args("Nombre largo", slug));
    expect(first.slug).toBe(slug);
    expect(second.slug).toHaveLength(59);
    expect(second.slug.endsWith("-2")).toBe(true);
    expect(validateSlug(second.slug)).toEqual({ valid: true });
  });

  it("normalizes omitted slugs like the shared suggestion, including short and reserved names", async () => {
    for (const name of [`José y María ${tag}`, "💐💐", "Á!", ...BLOCKED_SLUGS.filter((slug) => SLUG_REGEX.test(slug)).map((slug) => `${slug}!`)]) {
      const result = await confirm(await args(name));
      expect(result.slug).toMatch(new RegExp(`^${suggestEventSlug(name)}(?:-[0-9]+)?$`));
    }
  });

  it("rejects invalid and reserved explicit slugs transactionally and keeps the RPC private", async () => {
    const input = await args("Acceso protegido");
    for (const slug of ["organizer", "request", "start", "invitaciones", "auth", "ab", "a".repeat(61), "Boda de José", "alma--xv"]) {
      expect((await service.rpc("confirm_base_invitation_request", { ...input, p_slug: slug })).error?.message).toContain("Invalid invitation slug");
    }
    expect((await service.from("service_requests").select("project_id,status").eq("id", input.p_request_id).single()).data).toEqual({ project_id: null, status: "qualified" });
    for (const client of [anonClient(), await plainUserClient()]) {
      expect((await client.rpc("confirm_base_invitation_request", { ...input, p_slug: `privado-${tag}` })).error).not.toBeNull();
    }
  });
});
