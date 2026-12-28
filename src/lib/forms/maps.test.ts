import { describe, expect, it } from "vitest";
import { extractMapsUrl, isGoogleMapsUrl } from "./maps";

describe("Google Maps links", () => {
  it.each(["https://maps.app.goo.gl/AbC123", "https://goo.gl/maps/AbC123", "https://maps.google.com/?q=salon", "https://www.google.com/maps/place/Salon", "https://www.google.com.co/maps/place/Salon"])("accepts %s", (url) => {
    expect(isGoogleMapsUrl(url)).toBe(true);
  });
  it.each(["https://maps.app.goo.gl/", "https://goo.gl/AbC123", "http://maps.google.com", "https://waze.com/ul/abc", "https://google.com.co.evil.test/maps", "https://www.google.com/search?q=salon"])("rejects %s", (url) => {
    expect(isGoogleMapsUrl(url)).toBe(false);
  });
  it("takes the link out of the text that the phone shares", () => {
    expect(extractMapsUrl("Salón Los Olivos\nhttps://maps.app.goo.gl/AbC123")).toBe("https://maps.app.goo.gl/AbC123");
    expect(extractMapsUrl("maps.app.goo.gl/AbC123")).toBe("https://maps.app.goo.gl/AbC123");
    expect(extractMapsUrl("  https://waze.com/ul/abc ")).toBe("https://waze.com/ul/abc");
  });
});
