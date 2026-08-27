import { describe, it, expect } from "vitest";
import { templateRegistry, getTemplate } from "./registry";
import { TemplateIdSchema } from "@/lib/validation/event";
import { basicEventV1Compose } from "./basic-event-v1/compose";
import { editorialCalidaV1Compose } from "./editorial-calida-v1/compose";
import { eleganteV1Compose } from "./elegante-v1/compose";

describe("registry ↔ TemplateIdSchema parity (ADR-0002 rule 1)", () => {
  it("registry keys equal the static enum options, same order", () => {
    expect(Object.keys(templateRegistry)).toEqual([...TemplateIdSchema.options]);
  });

  it("enum options equal the registry keys (drift in either direction fails)", () => {
    expect([...TemplateIdSchema.options]).toEqual(Object.keys(templateRegistry));
  });
});

describe("compose adapter completeness (ADR-0002 rule 2)", () => {
  const COMPOSES = {
    "basic-event-v1": basicEventV1Compose,
    "editorial-calida-v1": editorialCalidaV1Compose,
    "elegante-v1": eleganteV1Compose,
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
    expect(typeof eleganteV1Compose.wrap).toBe("function");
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
