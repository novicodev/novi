import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createClient as supabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { serviceClient, testEnv } from "./helpers";
import { organizerEmail } from "@/lib/organizer/credentials";

const { sessionClient } = vi.hoisted(() => ({ sessionClient: vi.fn() }));
vi.mock("@/lib/supabase/server", async () => ({
  createClient: sessionClient,
  createServiceRoleClient: (await import("./helpers")).serviceClient,
}));
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate: vi.fn() }));
import { getOrganizerRsvpLinkConfig } from "@/lib/actions/organizer-accounts";

const service = serviceClient();
const slug = `organizer-meta-${crypto.randomUUID().slice(0, 8)}`;
let userId: string;
let eventId: string;
let organizer: SupabaseClient;
beforeAll(async () => {
  const user = await service.auth.admin.createUser({
    email: organizerEmail(slug),
    password: "Organizer-meta-123",
    email_confirm: true,
  });
  expect(user.error).toBeNull();
  userId = user.data.user!.id;
  expect(
    (await service.from("organizer_accounts").insert({ user_id: userId, slug })).error,
  ).toBeNull();
  const event = await service
    .from("events")
    .insert({ name: "Nombre privado del evento propio", slug, type: "event" })
    .select("id")
    .single();
  expect(event.error).toBeNull();
  eventId = event.data!.id;
  const env = testEnv();
  organizer = supabaseClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  });
  expect(
    (
      await organizer.auth.signInWithPassword({
        email: organizerEmail(slug),
        password: "Organizer-meta-123",
      })
    ).error,
  ).toBeNull();
  sessionClient.mockResolvedValue(organizer);
});
afterAll(async () => {
  await service.from("events").delete().eq("id", eventId);
  await service.auth.admin.deleteUser(userId);
});

describe("session-owned organizer metadata", () => {
  it("resolves the name only after matching the active account to its signed-in user", async () => {
    expect(await getOrganizerRsvpLinkConfig()).toMatchObject({
      slug,
      eventName: "Nombre privado del evento propio",
      deploymentRef: null,
      routeRef: null,
    });
  });
  it("returns no metadata for a revoked account", async () => {
    expect(
      (await service.from("organizer_accounts").update({ status: "revoked" }).eq("user_id", userId))
        .error,
    ).toBeNull();
    expect(await getOrganizerRsvpLinkConfig()).toBeNull();
  });
  it("returns no metadata when there is no authenticated user", async () => {
    sessionClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: null }, error: null }) },
    });
    expect(await getOrganizerRsvpLinkConfig()).toBeNull();
  });
});
