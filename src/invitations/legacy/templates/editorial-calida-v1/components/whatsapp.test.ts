import { describe, it, expect } from "vitest";
import { buildWhatsAppUrl } from "./whatsapp";

describe("buildWhatsAppUrl", () => {
  it("returns null when number is null/empty", () => {
    expect(buildWhatsAppUrl(null, "Hola", "Ana")).toBeNull();
    expect(buildWhatsAppUrl("", "Hola", "Ana")).toBeNull();
    expect(buildWhatsAppUrl("   ", "Hola", null)).toBeNull();
  });

  it("strips non-digits and builds wa.me url", () => {
    const url = buildWhatsAppUrl("+52 55 1234-5678", "Hola", null);
    expect(url).toBe("https://wa.me/525512345678?text=Hola");
  });

  it("encodes message + guest with 80ch guest slice", () => {
    const guest = "a".repeat(120);
    const url = buildWhatsAppUrl("525512345678", "Confirmo", guest);
    expect(url).not.toBeNull();
    // guest should be truncated to 80 via sanitizeGuest inside builder
    const decoded = decodeURIComponent(url!.split("?text=")[1]);
    expect(decoded.length).toBeLessThanOrEqual("Confirmo ".length + 80);
    expect(decoded).toContain("Confirmo");
  });

  it("joins message and guest with space and encodes", () => {
    const url = buildWhatsAppUrl("525512345678", "Confirmo asistencia", "Ana");
    expect(url).toBe(
      `https://wa.me/525512345678?text=${encodeURIComponent("Confirmo asistencia Ana")}`
    );
  });

  it("returns wa.me without text when message and guest empty", () => {
    const url = buildWhatsAppUrl("525512345678", null, null);
    expect(url).toBe("https://wa.me/525512345678");
    const url2 = buildWhatsAppUrl("525512345678", "   ", "   ");
    expect(url2).toBe("https://wa.me/525512345678");
  });
});
