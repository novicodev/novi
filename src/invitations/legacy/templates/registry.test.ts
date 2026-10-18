import { describe, it, expect } from "vitest";
import { templateRegistry, getTemplate, isValidTemplateId } from "./registry";
import { basicEventV1Compose } from "./basic-event-v1/compose";
import { editorialCalidaV1Compose } from "./editorial-calida-v1/compose";

describe("compose adapter completeness (ADR-0002 rule 2)", () => {
  const COMPOSES = {
    "basic-event-v1": basicEventV1Compose,
    "editorial-calida-v1": editorialCalidaV1Compose,
  } as const;

  it.each(Object.keys(COMPOSES) as (keyof typeof COMPOSES)[])(
    "%s: Object.keys(adapters) deep-equals renderOrder",
    (id) => {
      const entry = templateRegistry[id];
      expect(Object.keys(COMPOSES[id].adapters)).toEqual([...entry.renderOrder]);
    }
  );

  it("every compose exposes a callable wrap", () => {
    expect(typeof basicEventV1Compose.wrap).toBe("function");
    expect(typeof editorialCalidaV1Compose.wrap).toBe("function");
  });
});

describe("registry guest-identity support flag (RSC carve-out gate)", () => {
  it("every registered template declares supportsGuestIdentity as a boolean", () => {
    for (const id of Object.keys(templateRegistry) as (keyof typeof templateRegistry)[]) {
      expect(typeof getTemplate(id)?.supportsGuestIdentity).toBe("boolean");
    }
  });

  it("editorial-calida-v1 consumes guest identity; basic-event-v1 does not", () => {
    expect(getTemplate("editorial-calida-v1")?.supportsGuestIdentity).toBe(true);
    expect(getTemplate("basic-event-v1")?.supportsGuestIdentity).toBe(false);
  });
});


describe("retired and invalid legacy identities", () => {
  it.each(["elegante-v1", "unknown", "__proto__", "constructor", "toString"])("rejects %s without inherited entries or a fallback", (id) => {
    expect(getTemplate(id)).toBeNull();
    expect(isValidTemplateId(id)).toBe(false);
  });
});
