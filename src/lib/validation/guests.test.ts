import { afterEach, describe, expect, it } from "vitest";
import { countGuestStatuses, resolveSiteUrl } from "./guests";

describe("resolveSiteUrl", () => {
  const original = process.env.NEXT_PUBLIC_SITE_URL;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_URL;
    } else {
      process.env.NEXT_PUBLIC_SITE_URL = original;
    }
  });

  it("falls back to http://localhost:3000 when NEXT_PUBLIC_SITE_URL is unset", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(resolveSiteUrl()).toBe("http://localhost:3000");
  });

  it("uses the configured NEXT_PUBLIC_SITE_URL when set", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://invita.example.com/";
    expect(resolveSiteUrl()).toBe("https://invita.example.com/");
  });
});

describe("countGuestStatuses", () => {
  it("counts each status and the total over the given rows", () => {
    const rows = [
      { status: "pending" as const },
      { status: "confirmed" as const },
      { status: "pending" as const },
      { status: "declined" as const },
    ];
    expect(countGuestStatuses(rows)).toEqual({
      pending: 2,
      confirmed: 1,
      declined: 1,
      total: 4,
    });
  });

  it("returns zeroed counts for an empty list", () => {
    expect(countGuestStatuses([])).toEqual({
      pending: 0,
      confirmed: 0,
      declined: 0,
      total: 0,
    });
  });
});