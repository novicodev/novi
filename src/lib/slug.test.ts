import { describe, it, expect } from "vitest";
import {
  BLOCKED_SLUGS,
  generateSlug,
  suggestEventSlug,
  generateUniqueProjectSlug,
  isBlockedSlug,
  isValidSlug,
  SLUG_REGEX,
  validateSlug,
} from "./slug";

describe("slug — SLUG_REGEX", () => {
  it("accepts valid slugs", () => {
    expect(SLUG_REGEX.test("hola")).toBe(true);
    expect(SLUG_REGEX.test("mi-evento-2026")).toBe(true);
    expect(SLUG_REGEX.test("abc123")).toBe(true);
    expect(SLUG_REGEX.test("a-b-c")).toBe(true);
  });

  it("rejects invalid shapes", () => {
    expect(SLUG_REGEX.test("-hola")).toBe(false);
    expect(SLUG_REGEX.test("hola-")).toBe(false);
    expect(SLUG_REGEX.test("hola--mundo")).toBe(false);
    expect(SLUG_REGEX.test("Hola")).toBe(false);
    expect(SLUG_REGEX.test("hola_mundo")).toBe(false);
    expect(SLUG_REGEX.test("hola mundo")).toBe(false);
  });
});

describe("slug — blocklist", () => {
  it("blocks known slugs case-insensitively", () => {
    for (const s of BLOCKED_SLUGS) {
      expect(isBlockedSlug(s)).toBe(true);
      expect(isBlockedSlug(s.toUpperCase())).toBe(true);
    }
  });

  it("does not block regular slugs", () => {
    expect(isBlockedSlug("valentina-xv")).toBe(false);
    expect(isBlockedSlug("mi-fiesta")).toBe(false);
  });
});

describe("slug — isValidSlug", () => {
  it("enforces 3–60 length", () => {
    expect(isValidSlug("ab")).toBe(false);
    expect(isValidSlug("abc")).toBe(true);
    expect(isValidSlug("a".repeat(60))).toBe(true);
    expect(isValidSlug("a".repeat(61))).toBe(false);
  });

  it("enforces regex", () => {
    expect(isValidSlug("valid-slug")).toBe(true);
    expect(isValidSlug("Invalid")).toBe(false);
  });
});

describe("slug — validateSlug", () => {
  it("returns BLOCKED_SLUG before length/format", () => {
    expect(validateSlug("admin")).toEqual({ valid: false, reason: "BLOCKED_SLUG" });
  });

  it("returns INVALID_LENGTH", () => {
    expect(validateSlug("ab")).toEqual({ valid: false, reason: "INVALID_LENGTH" });
  });

  it("returns INVALID_FORMAT", () => {
    expect(validateSlug("ab-")).toEqual({ valid: false, reason: "INVALID_FORMAT" });
  });

  it("returns valid true for good slug", () => {
    expect(validateSlug("valentina-xv-2026")).toEqual({ valid: true });
  });
});

describe("slug — generateSlug", () => {
  it("lowercases and replaces non-alnum with dash", () => {
    expect(generateSlug("Valentina XV")).toBe("valentina-xv");
    expect(generateSlug("  Hola Mundo  ")).toBe("hola-mundo");
  });

  it("strips diacritics", () => {
    expect(generateSlug("Fiesta de José")).toBe("fiesta-de-jose");
  });

  it("collapses multiple dashes and trims", () => {
    expect(generateSlug("hola---mundo")).toBe("hola-mundo");
    expect(generateSlug("--hola--")).toBe("hola");
  });

  it("falls back to evento on empty", () => {
    expect(generateSlug("   ")).toBe("evento");
    expect(generateSlug("---")).toBe("evento");
  });

  it("handles mixed separators", () => {
    expect(generateSlug("a_b.c d")).toBe("a-b-c-d");
  });
});

describe("slug — generateUniqueProjectSlug", () => {
  it("returns base when no collision exists", async () => {
    const existsFn = async () => false;
    const slug = await generateUniqueProjectSlug("salome-port", existsFn);
    expect(slug).toBe("salome-port");
  });

  it("returns base-2 when base collides once", async () => {
    const seen = new Set(["salome-port"]);
    const existsFn = async (s: string) => seen.has(s);
    const slug = await generateUniqueProjectSlug("salome-port", existsFn);
    expect(slug).toBe("salome-port-2");
  });

  it("returns base-3 when base and base-2 collide", async () => {
    const seen = new Set(["salome-port", "salome-port-2"]);
    const existsFn = async (s: string) => seen.has(s);
    const slug = await generateUniqueProjectSlug("salome-port", existsFn);
    expect(slug).toBe("salome-port-3");
  });

  it("handles up to 10 collisions", async () => {
    const slugs = new Set(["mi-fiesta"]);
    for (let i = 2; i <= 10; i++) slugs.add(`mi-fiesta-${i}`);
    const existsFn = async (s: string) => slugs.has(s);
    const slug = await generateUniqueProjectSlug("mi-fiesta", existsFn);
    expect(slug).toBe("mi-fiesta-11");
  });

  it("falls back to evento when base is empty or whitespace", async () => {
    const existsFn = async () => false;
    expect(await generateUniqueProjectSlug("", existsFn)).toBe("evento");
    expect(await generateUniqueProjectSlug("   ", existsFn)).toBe("evento");
  });

  it("works without existsFn (always returns a string)", async () => {
    const slug = await generateUniqueProjectSlug("test-slug");
    expect(typeof slug).toBe("string");
    expect(slug.length).toBeGreaterThan(0);
  });

  it("calls existsFn with each candidate in order", async () => {
    const seen = new Set(["salome-port", "salome-port-2"]);
    const calls: string[] = [];
    const existsFn = async (s: string) => {
      calls.push(s);
      return seen.has(s);
    };
    const slug = await generateUniqueProjectSlug("salome-port", existsFn);
    expect(slug).toBe("salome-port-3");
    expect(calls).toEqual(["salome-port", "salome-port-2", "salome-port-3"]);
  });
});

describe("slug — natural event identity", () => {
  it("suggests a bounded, valid slug from the confirmed event name", () => {
    expect(suggestEventSlug("Boda de Miléidy Vázquez")).toBe("boda-de-mileidy-vazquez");
    for (const name of ["Á", "💐", "---", "a".repeat(100), "a".repeat(59) + " fiesta"]) {
      expect(validateSlug(suggestEventSlug(name))).toEqual({ valid: true });
    }
  });
  it("keeps application routes unavailable for invitation identities", () => {
    for (const route of ["organizer", "request", "start", "i", "privacidad", "condiciones", "invitaciones", "robots", "sitemap"]) {
      expect(isBlockedSlug(route)).toBe(true);
      expect(suggestEventSlug(route)).toBe(`evento-${route}`);
    }
  });
});
