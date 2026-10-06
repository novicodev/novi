import { describe, expect, it } from "vitest";
import { InvitationConfigV1PublishedSchema } from "./invitationConfigV1";
import { renderInvitationConfigV1 } from "./renderInvitationConfigV1";

describe("InvitationConfigV1 renderer boundary", () => {
  it("projects the exact published config without exposing internal enums", () => {
    const sha = "a".repeat(64);
    const config = InvitationConfigV1PublishedSchema.parse({
      schemaVersion: 1,
      release: { implementationKey: "shared-runtime", version: 1 },
      provenance: {
        source: "event-form-answers",
        sourceRevision: 1,
        capturedAt: "2026-09-25T04:00:00.000Z",
        sources: {
          facts: { fingerprint: sha },
          brief: { revision: 2, fingerprint: sha },
          entitlements: { fingerprint: sha },
          assets: { count: 1, fingerprint: sha },
        },
      },
      publicFacts: {
        event: {
          slug: "ana-xv",
          name: "XV de Ana",
          type: "xv",
          startsAt: "2027-02-20T19:00:00-05:00",
          timeZone: "America/Bogota",
          venue: { name: "Casa Loma", address: "Calle 1" },
        },
      },
      content: {
        hero: { title: "XV de Ana", protagonist: "Ana", venueLabel: "Casa Loma" },
        narrative: { opening: { paragraphs: ["Acompáñanos."], attribution: "Ana" } },
        moments: [{ kind: "event", date: "2027-02-20", time: "19:00", venue: { name: "Casa Loma", address: "Calle 1" } }],
        details: {
          dressCode: { code: "semi_formal", notes: "Vestido midi" },
          reservedColors: { tokens: ["white", "gold"] },
          gifts: { mode: "cash_envelopes" },
        },
        footer: null,
      },
      design: {
        plan: { key: "garden-ceremony", revision: 1 },
        composition: {
          layoutKey: "garden-editorial",
          variants: { hero: "full-bleed", details: "timeline", rsvp: "cta" },
          heroFocalPoint: "right",
        },
        theme: { colorPalette: "sage-rose", typography: "serif-script" },
        decorations: [],
      },
      capabilities: {
        countdown: { payload: { target: "event-start" }, fallback: "omit" },
        whatsappRsvp: {
          payload: { phone: "573001234567", message: "Confirmo mi asistencia." },
          fallback: "omit",
        },
      },
      assets: [{ path: "runtime/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.png", role: "hero", alt: "Retrato de Ana" }],
    });

    const rendered = renderInvitationConfigV1({
      config,
      assets: [{ ...config.assets[0], src: "https://public.example/runtime/ana.png" }],
    });

    expect(rendered).toMatchObject({
      facts: config.publicFacts,
      moments: config.content.moments,
      heroFocalPoint: "right",
      capabilities: ["countdown", "rsvp-whatsapp"],
      rsvp: { channel: "whatsapp", phone: "573001234567", message: "Confirmo mi asistencia." },
      assets: [{ src: "https://public.example/runtime/ana.png" }],
      content: {
        details: [
          { title: "Código de vestuario", body: "Semiformal · Vestido midi" },
          { title: "Colores reservados", body: "blanco, dorado" },
          { title: "Regalos", body: "Lluvia de sobres" },
        ],
      },
    });
    expect(rendered.narrative).toEqual(config.content.narrative);
    expect(rendered.content.invitation).toEqual({ paragraphs: [] });
    expect(JSON.stringify(rendered)).not.toContain("semi_formal");
    expect(JSON.stringify(rendered)).not.toContain("cash_envelopes");
  });
});
