import { describe, expect, it } from "vitest";
import { normalizeWhatsAppPhone, resolveWhatsAppRsvpPayload } from "./whatsappRsvp";

describe("Shared Runtime WhatsApp RSVP payload", () => {
  it("normalizes a valid server-supplied contact without inferring a country code", () => {
    expect(normalizeWhatsAppPhone("+57 (315) 438-3873")).toBe("573154383873");
    expect(normalizeWhatsAppPhone("315 438 3873")).toBe("3154383873");
  });

  it("omits unsafe or incomplete contacts instead of constructing a public action", () => {
    expect(normalizeWhatsAppPhone("https://example.test/wa")).toBeNull();
    expect(normalizeWhatsAppPhone("123456")).toBeNull();
    expect(normalizeWhatsAppPhone("1234567890123456")).toBeNull();
  });

  it("adds the Colombian code to a mobile saved without it", () => {
    const payload = (contact: string) => resolveWhatsAppRsvpPayload({ eventName: "XV de Ana", candidate: { presence: "present", value: { channel: "whatsapp", contact }, sources: ["form_answers.xvRsvpPhone"] } })?.phone;
    expect(payload("315 438 3873")).toBe("573154383873");
    expect(payload("57 315 438 3873")).toBe("573154383873");
    expect(payload("+1 305 555 0101")).toBe("13055550101");
  });

  it("builds only a server-owned message and optional deadline", () => {
    expect(resolveWhatsAppRsvpPayload({
      eventName: "XV de Ana",
      candidate: {
        presence: "present",
        value: { channel: "whatsapp", contact: "+57 315 438 3873", deadline: "2026-10-01" },
        sources: ["form_answers.xvRsvpPhone"],
      },
    })).toEqual({
      channel: "whatsapp",
      phone: "573154383873",
      message: "Quiero confirmar mi asistencia a XV de Ana.",
      deadline: "2026-10-01",
    });
  });
});
