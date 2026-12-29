import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReactRsvpCapabilitiesSchema } from "@/invitations/kit/rsvp/contract";
import { NoviSignature } from "./NoviSignature";
import { isSigned, noviSignature, signatureHref, signsNextDraft, withSignature } from "./signature";

const plain = { capabilities: { countdown: { payload: { target: "event-start" }, fallback: "omit" } } };

describe("«Hecha con novi»", () => {
  it("is one link to the catalog that says the design and carries no referrer", () => {
    const html = renderToStaticMarkup(<NoviSignature data={withSignature(plain, true)} design="olivo" />);
    expect(html.replace(/<[^>]+>/g, "")).toBe("Hecha con ");
    expect(html).toContain('aria-label="Novi"');
    expect(html).toContain('rel="noopener noreferrer"');
    const url = new URL(signatureHref("olivo"), "https://invitanovi.com");
    expect([url.pathname, ...url.searchParams]).toEqual(["/invitaciones", ["utm_source", "invitacion"], ["utm_medium", "firma"], ["utm_content", "olivo"]]);
  });
  it("shows nothing in an invitation from before it existed", () => {
    expect(renderToStaticMarkup(<NoviSignature data={plain} design="olivo" />)).toBe("");
  });
  it("is put and taken away without touching the rest", () => {
    const signed = withSignature(plain, true);
    expect(signed).toEqual({ capabilities: { ...plain.capabilities, noviSignature } });
    expect(ReactRsvpCapabilitiesSchema.safeParse(signed.capabilities).success).toBe(true);
    expect(withSignature(signed, false)).toEqual(plain);
    expect(isSigned(plain)).toBe(false);
  });
  it("signs the first draft and then keeps what the saved one has, unless the operator chooses", () => {
    expect(signsNextDraft(null)).toBe(true);
    expect(signsNextDraft(plain)).toBe(false);
    expect(signsNextDraft(withSignature(plain, true))).toBe(true);
    expect(signsNextDraft(plain, true)).toBe(true);
    expect(signsNextDraft(withSignature(plain, true), false)).toBe(false);
  });
});
