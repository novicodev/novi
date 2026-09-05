import { describe, expect, it } from "vitest";
import { buildWhatsAppRsvpUrl } from "./whatsapp";

describe("runtime WhatsApp RSVP URL", () => {
  it("injects a sanitized guest name", () => {
    const url = buildWhatsAppRsvpUrl({
      phone: "+57 315 438 3873",
      message: "Confirmo mi asistencia.",
      guestName: "  Ana María  ",
    });
    expect(url).toContain("https://wa.me/573154383873");
    expect(decodeURIComponent(url ?? "")).toContain("Hola, soy Ana María. Confirmo mi asistencia.");
  });
});
