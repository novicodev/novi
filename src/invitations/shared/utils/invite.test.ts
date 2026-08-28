import { describe, expect, it } from "vitest";
import { inviteSegments } from "./invite";

/**
 * InviteBlock data (spec: shared-primitives — "InviteBlock composes
 * familia → nombres → CTA"). Pure normalization: the component renders the
 * three hierarchy levels in order, skipping levels the event did not set.
 */

describe("inviteSegments", () => {
  it("composes the familia → nombres → CTA hierarchy in order", () => {
    expect(inviteSegments("Familia Pérez", ["Ana", "Luis"], "Confirmar asistencia")).toEqual({
      familia: "Familia Pérez",
      nombres: ["Ana", "Luis"],
      cta: "Confirmar asistencia",
    });
  });

  it("drops null/empty/whitespace segments (missing familia or CTA)", () => {
    expect(inviteSegments(null, ["Ana"], null)).toEqual({
      familia: null,
      nombres: ["Ana"],
      cta: null,
    });
    expect(inviteSegments("  ", ["", "   ", "Ana"], "   ")).toEqual({
      familia: null,
      nombres: ["Ana"],
      cta: null,
    });
  });

  it("handles an undefined guest list (no nombres yet)", () => {
    expect(inviteSegments("Familia", undefined, "CTA")).toEqual({
      familia: "Familia",
      nombres: [],
      cta: "CTA",
    });
  });

  it("trims each segment individually", () => {
    expect(inviteSegments("  Familia Pérez  ", ["  Ana "], "  CTA  ")).toEqual({
      familia: "Familia Pérez",
      nombres: ["Ana"],
      cta: "CTA",
    });
  });
});