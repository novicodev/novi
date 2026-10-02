import { beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { anonClient, plainUserClient, serviceClient, testEnv, uniqueSlug } from "./helpers";

function clientForOrganizer(): SupabaseClient {
  const env = testEnv();
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
}

async function createOrganizer(slug: string): Promise<SupabaseClient> {
  const email = `organizer+${slug}@accounts.novi.invalid`;
  const password = "Organizer-password-123";
  const service = serviceClient();
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error(`organizer setup failed: ${error?.message ?? "missing user"}`);
  const { error: accountError } = await service.from("organizer_accounts").insert({ user_id: data.user.id, slug });
  if (accountError) throw new Error(`organizer account setup failed: ${accountError.message}`);
  const client = clientForOrganizer();
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw new Error(`organizer sign-in failed: ${signInError.message}`);
  return client;
}

describe("organizer_accounts guest RLS", () => {
  const ownSlug = uniqueSlug("organizer-own");
  const otherSlug = uniqueSlug("organizer-other");
  let organizer: SupabaseClient;
  let ownGuestId: string;
  let otherGuestId: string;

  beforeAll(async () => {
    organizer = await createOrganizer(ownSlug);
    await createOrganizer(otherSlug);
    const service = serviceClient();
    const { data, error } = await service.from("guests").insert([
      { slug: ownSlug, token: crypto.randomUUID(), name: "Invitado propio" },
      { slug: otherSlug, token: crypto.randomUUID(), name: "Invitado ajeno" },
    ]).select("id, slug");
    if (error || !data) throw new Error(`guest setup failed: ${error?.message ?? "missing rows"}`);
    ownGuestId = data.find((guest) => guest.slug === ownSlug)!.id;
    otherGuestId = data.find((guest) => guest.slug === otherSlug)!.id;
  });

  it("denies anonymous and plain authenticated reads", async () => {
    const anon = await anonClient().from("guests").select("id").eq("slug", ownSlug);
    expect(anon.error?.code).toBe("42501");

    const plain = await plainUserClient();
    const result = await plain.from("guests").select("id").eq("slug", ownSlug);
    expect(result.error).toBeNull();
    expect(result.data).toEqual([]);
  });

  it("allows an active organizer to read and mutate only its slug", async () => {
    const own = await organizer.from("guests").select("id, slug").eq("slug", ownSlug);
    expect(own.error).toBeNull();
    expect(own.data).toHaveLength(1);

    const foreign = await organizer.from("guests").select("id").eq("slug", otherSlug);
    expect(foreign.error).toBeNull();
    expect(foreign.data).toEqual([]);

    const ownInsert = await organizer
      .from("guests")
      .insert({ slug: ownSlug, token: crypto.randomUUID(), name: "Creado por organizador" })
      .select("id, slug")
      .single();
    expect(ownInsert.error).toBeNull();
    expect(ownInsert.data?.slug).toBe(ownSlug);

    const foreignInsert = await organizer
      .from("guests")
      .insert({ slug: otherSlug, token: crypto.randomUUID(), name: "Inserción ajena" });
    expect(foreignInsert.error?.code).toBe("42501");

    const update = await organizer.from("guests").update({ status: "confirmed" }).eq("id", ownGuestId).select("id").maybeSingle();
    expect(update.error).toBeNull();
    expect(update.data?.id).toBe(ownGuestId);

    await organizer.from("guests").update({ status: "declined" }).eq("id", otherGuestId);
    const { data: untouched } = await serviceClient().from("guests").select("status").eq("id", otherGuestId).single();
    expect(untouched?.status).toBe("pending");
  });

  it("cannot move a guest or update its token", async () => {
    const move = await organizer.from("guests").update({ slug: otherSlug }).eq("id", ownGuestId);
    expect(move.error?.code).toBe("42501");
    const token = await organizer.from("guests").update({ token: "c".repeat(24) }).eq("id", ownGuestId);
    expect(token.error?.code).toBe("42501");

    const { data } = await serviceClient().from("guests").select("slug, token").eq("id", ownGuestId).single();
    expect(data?.slug).toBe(ownSlug);
    expect(data?.token).not.toBe("c".repeat(24));
  });

  it("blocks an already-issued organizer session immediately after revocation", async () => {
    const service = serviceClient();
    const { error } = await service.from("organizer_accounts").update({ status: "revoked" }).eq("slug", ownSlug);
    expect(error).toBeNull();

    const read = await organizer.from("guests").select("id").eq("slug", ownSlug);
    expect(read.error).toBeNull();
    expect(read.data).toEqual([]);
    await organizer.from("guests").update({ status: "declined" }).eq("id", ownGuestId);
    const { data } = await service.from("guests").select("status").eq("id", ownGuestId).single();
    expect(data?.status).toBe("confirmed");
  });
});
