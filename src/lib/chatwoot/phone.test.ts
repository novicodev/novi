import { describe, expect, it } from "vitest";
import { toE164, whatsappSourceId } from "./phone";

describe("toE164", () => {
  it("adds +57 to Colombian mobiles and new landlines written without country code", () => {
    expect(toE164("300 123 4567")).toBe("+573001234567");
    expect(toE164("(310) 555-12-34")).toBe("+573105551234");
    expect(toE164("601 234 5678")).toBe("+576012345678");
  });

  it("keeps numbers that already carry a country code", () => {
    expect(toE164("+57 300 123 4567")).toBe("+573001234567");
    expect(toE164("573001234567")).toBe("+573001234567");
    expect(toE164("0057 300 123 4567")).toBe("+573001234567");
    expect(toE164("+52 55 1234 5678")).toBe("+525512345678");
    expect(toE164("+1 (415) 555-0100")).toBe("+14155550100");
  });

  it("rejects empty, too short, too long and non-numeric values", () => {
    for (const raw of [null, undefined, "", "   ", "abc", "12345", "+0573001234567", "1234567890123456", "300-123-4567 ext 9", "5551234567"]) {
      expect(toE164(raw)).toBeNull();
    }
  });
});

describe("whatsappSourceId", () => {
  it("is the E.164 number without the plus sign", () => {
    expect(whatsappSourceId("+573001234567")).toBe("573001234567");
  });
});
