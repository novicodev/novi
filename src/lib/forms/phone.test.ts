import { describe, expect, it } from "vitest";
import { completePhone } from "./phone";

describe("completePhone", () => {
  it.each(["3001234567", "300 123 4567", " (300) 123-4567 ", "573001234567", "0057 300 123 4567"])("adds the Colombian code to %s", (value) => {
    expect(completePhone(value)).toBe("+57 300 123 4567");
  });
  it.each(["+573001234567", "+57 300 123 4567", "+1 305 555 0101", "+34 600 000 001"])("keeps %s as written", (value) => {
    expect(completePhone(value)).toBe(value);
  });
  it.each(["", "123456", "+57 300 123", "1 305 555 0101", "600 000 001", "300 123 4567 o 301 123 4567", "https://wa.me/573001234567"])("does not guess for %s", (value) => {
    expect(completePhone(value)).toBeNull();
  });
});
