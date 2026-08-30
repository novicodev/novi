import { describe, expect, it } from "vitest";
import { buildAnswersSchema, buildReachableAnswersSchema, EventFormAnswersSchema } from "./answersSchema";
import { baseEventFormDefinition, getEventFormDefinition } from "./registry";

/**
 * R5 / design D6 — permissive answers schema derived from the registry.
 *
 * RED→GREEN contract (tasks 1.8/1.9): EVERY key optional; STRICT when present
 * (trim / maxLength / no-markup; `guestCount` `/^\d{1,5}$/`; real calendar
 * dates; HH:mm times; valid EventType). A field hidden by capabilities never
 * appears in the tree → its absence must NEVER block validation.
 */

const validBodaTree = {
  type: "boda",
  celebrant: "Ana y Luis",
  date: "2030-06-15",
  time: "19:30",
  location: "Salón Central",
  address: "Av. Siempre Viva 742",
  guestCount: "120",
  additionalInfo: "Fiesta en el jardín",
  coupleNames: "Ana y Luis",
  ceremonyInfo: "Ceremonia al atardecer",
  hosts: "Familia Pérez",
  message: "Los esperamos con alegría",
  welcome: "Bienvenidos",
  celebrationInfo: "Mesa de dulces",
  dressCode: "Elegante",
  gifts: "Mesa de regalos",
  rsvp: true,
};

describe("EventFormAnswersSchema (registry-derived, permissive)", () => {
  it("parses a valid full boda answers tree", () => {
    const result = EventFormAnswersSchema.safeParse(validBodaTree);
    expect(result.success).toBe(true);
  });

  it("accepts a tree missing capability-hidden fields (absence never blocks)", () => {
    // Premium-less package: no hosts/dressCode/gifts/rsvp answers at all.
    const result = EventFormAnswersSchema.safeParse({ type: "boda", celebrant: "Ana y Luis" });
    expect(result.success).toBe(true);
  });

  it("accepts an empty tree (pre-onboarding / hidden-everything parity)", () => {
    expect(EventFormAnswersSchema.safeParse({}).success).toBe(true);
  });

  it("rejects an invalid guestCount (not /^\\d{1,5}$/)", () => {
    for (const bad of ["12a", "120000", "-3", "12.5"]) {
      expect(EventFormAnswersSchema.safeParse({ ...validBodaTree, guestCount: bad }).success).toBe(
        false,
      );
    }
    expect(EventFormAnswersSchema.safeParse({ ...validBodaTree, guestCount: "120" }).success).toBe(
      true,
    );
  });

  it("rejects an impossible calendar date", () => {
    expect(
      EventFormAnswersSchema.safeParse({ ...validBodaTree, date: "2030-02-31" }).success,
    ).toBe(false);
    expect(
      EventFormAnswersSchema.safeParse({ ...validBodaTree, date: "15/06/2030" }).success,
    ).toBe(false);
  });

  it("rejects a malformed time", () => {
    expect(EventFormAnswersSchema.safeParse({ ...validBodaTree, time: "7:30 PM" }).success).toBe(
      false,
    );
    expect(EventFormAnswersSchema.safeParse({ ...validBodaTree, time: "25:00" }).success).toBe(
      false,
    );
  });

  it("rejects an unknown event type and markup in text answers", () => {
    expect(EventFormAnswersSchema.safeParse({ ...validBodaTree, type: "conference" }).success).toBe(
      false,
    );
    expect(
      EventFormAnswersSchema.safeParse({ ...validBodaTree, celebrant: "<script>alert(1)</script>" })
        .success,
    ).toBe(false);
  });

  it("rejects a boolean where a string is required and a string where a toggle is required", () => {
    expect(EventFormAnswersSchema.safeParse({ ...validBodaTree, guestCount: true }).success).toBe(
      false,
    );
    expect(EventFormAnswersSchema.safeParse({ ...validBodaTree, rsvp: "yes" }).success).toBe(
      false,
    );
  });

  it("trims string answers on parse (normalized shape)", () => {
    const result = EventFormAnswersSchema.safeParse({
      ...validBodaTree,
      celebrant: "  Ana y Luis  ",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.celebrant).toBe("Ana y Luis");
  });

  it("covers the boda delta keys (coupleNames/ceremonyInfo) as first-class schema keys", () => {
    const result = EventFormAnswersSchema.safeParse(validBodaTree);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.coupleNames).toBe("Ana y Luis");
      expect(result.data.ceremonyInfo).toBe("Ceremonia al atardecer");
    }
  });
});

describe("buildAnswersSchema (generic builder)", () => {
  it("derives a working schema from any definition (filtered or merged)", () => {
    const baseSchema = buildAnswersSchema(baseEventFormDefinition);
    const baseOnly = baseSchema.safeParse({ type: "otro", celebrant: "Luis" });
    expect(baseOnly.success).toBe(true);
    if (baseOnly.success) {
      expect(baseOnly.data.type).toBe("otro");
      expect(baseOnly.data.celebrant).toBe("Luis");
    }
    // The base schema never validates delta keys (they belong to the boda def).
    expect(baseSchema.safeParse({ type: "boda", coupleNames: "X" }).success).toBe(true);

    const bodaSchema = buildAnswersSchema(getEventFormDefinition("boda"));
    expect(bodaSchema.safeParse({ type: "boda", coupleNames: "Ana y Luis" }).success).toBe(true);
    expect(bodaSchema.safeParse({ guestCount: "abc" }).success).toBe(false);
  });

  it("builds a schema limited to the resolved reachable field set", () => {
    const schema = buildReachableAnswersSchema(getEventFormDefinition("otro"), ["date"]);
    expect(schema.safeParse({ date: "2030-06-15", celebrant: "ignored" }).data).toEqual({ date: "2030-06-15" });
  });

  it("validates option values for select controls when options are declared", () => {
    const withSelect = buildAnswersSchema({
      sections: [
        {
          id: "test",
          label: "Test",
          fields: [
            { id: "choice", label: "Elección", control: "select", options: [{ label: "A", value: "a" }, { label: "B", value: "b" }] },
          ],
        },
      ],
    });
    expect(withSelect.safeParse({ choice: "a" }).success).toBe(true);
    expect(withSelect.safeParse({ choice: "zzz" }).success).toBe(false);
  });

  it("accepts boolean toggles only", () => {
    const withToggle = buildAnswersSchema({
      sections: [{ id: "test", label: "Test", fields: [{ id: "flag", label: "Flag", control: "toggle" }] }],
    });
    expect(withToggle.safeParse({ flag: true }).success).toBe(true);
    expect(withToggle.safeParse({ flag: false }).success).toBe(true);
    expect(withToggle.safeParse({ flag: "true" }).success).toBe(false);
  });
});
