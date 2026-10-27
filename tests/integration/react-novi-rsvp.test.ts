import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminClient, anonClient, serviceClient } from "./helpers";
import { seedReactRsvpProject } from "../helpers/react-rsvp-fixture";
import { getNoviRsvpState, submitNoviRsvp } from "@/lib/guest-rsvp/novi-rsvp";

const fixtures: Awaited<ReturnType<typeof seedReactRsvpProject>>[] = [];
beforeAll(async () => {
  const actor = (await (await adminClient()).auth.getUser()).data.user!;
  for (const design of ["rosa-ceremonial", "xv-romantico"] as const) fixtures.push(await seedReactRsvpProject(serviceClient(), actor.id, design));
  fixtures.push(await seedReactRsvpProject(serviceClient(), actor.id, "rosa-ceremonial", false));
});
afterAll(async () => { for (const fixture of fixtures) await fixture.cleanup(); });

describe.sequential("existing RSVP RPC integration for React projects", () => {
  it("binds identity, cupos and state to the matching token and canonical project slug", async () => {
    for (const fixture of fixtures.slice(0, 2)) {
      expect(await getNoviRsvpState(anonClient(), fixture.token, fixture.slug)).toMatchObject({ name: fixture.guestName, cupos: fixture === fixtures[0] ? 1 : 3, status: "pending" });
      for (const token of ["", "malformed", "x".repeat(24), fixtures.find(other => other !== fixture)!.token]) expect(await getNoviRsvpState(anonClient(), token, fixture.slug)).toBeNull();
    }
  });
  it("confirms and declines only the matching guest; retains cupos and persists after a fresh client", async () => {
    const [a, b] = fixtures;
    expect(await submitNoviRsvp(anonClient(), b.token, a.slug, "confirmed")).toBeNull();
    expect(await submitNoviRsvp(anonClient(), a.token, a.slug, "confirmed")).toBe("confirmed");
    expect(await getNoviRsvpState(anonClient(), a.token, a.slug)).toMatchObject({ status: "confirmed", cupos: 1 });
    expect(await getNoviRsvpState(anonClient(), b.token, b.slug)).toMatchObject({ status: "pending", cupos: 3 });
    expect(await submitNoviRsvp(anonClient(), a.token, a.slug, "declined")).toBe("declined");
    expect(await submitNoviRsvp(anonClient(), a.token, a.slug, "invalid" as never)).toBeNull();
    expect(await getNoviRsvpState(anonClient(), a.token, a.slug)).toMatchObject({ status: "declined", cupos: 1 });
  });
  it("denies the non-contracted channel and anonymous table reads", async () => {
    const base = fixtures[2];
    expect(await getNoviRsvpState(anonClient(), base.token, base.slug)).toBeNull();
    expect(await submitNoviRsvp(anonClient(), base.token, base.slug, "confirmed")).toBeNull();
    expect((await anonClient().from("guests").select("*")).error?.code).toBe("42501");
  });
});
