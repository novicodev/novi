import { describe, expect, it } from "vitest";
import { buildRsvpLink } from "./build-rsvp-link";

describe("guest-rsvp build-rsvp-link — buildRsvpLink", () => {
  it("builds <siteUrl>/<slug>?invitacion=<token> exactly", () => {
    const token = "a".repeat(24);
    expect(buildRsvpLink("https://novi.app", "ana-xv", token)).toBe(
      `https://novi.app/ana-xv?invitacion=${token}`
    );
  });

  it("normalizes a trailing slash on the site url", () => {
    const token = "b".repeat(24);
    expect(buildRsvpLink("https://novi.app/", "ana-xv", token)).toBe(
      `https://novi.app/ana-xv?invitacion=${token}`
    );
    expect(buildRsvpLink("https://novi.app///", "ana-xv", token)).toBe(
      `https://novi.app/ana-xv?invitacion=${token}`
    );
  });

  it("works with the localhost fallback origin", () => {
    const token = "c".repeat(24);
    expect(buildRsvpLink("http://localhost:3000", "ana-xv", token)).toBe(
      `http://localhost:3000/ana-xv?invitacion=${token}`
    );
  });

  it("keeps the url-safe token intact in the query string", () => {
    const token = "A1b2_C3d4-E5f6_G7h8-I9j0_K1l2";
    const link = buildRsvpLink("https://novi.app", "ana-xv", token);
    expect(link).toContain(`?invitacion=${token}`);
    expect(new URL(link).searchParams.get("invitacion")).toBe(token);
  });
});
