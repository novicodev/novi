import { describe, expect, it, vi } from "vitest";
import { OrderScopeSchema, buildOrderSnapshot } from "./order";
import { defaultVariant, deliverableAddons, orderAmounts, orderDestination, orderProblems, orderScope, undeliverableAddons, type OrderDraft } from "./orderDraft";

vi.mock("server-only", () => ({}));

const draft = (changes: Partial<OrderDraft> = {}): OrderDraft => ({
  eventName: "XV de Valentina", eventSlug: "xv-de-valentina", design: "vitral", variant: "vidriera", byHand: false,
  addons: ["music", "photo-gallery"], payment: "full", otherPayment: "", adjusting: false, agreed: "", reason: "", ...changes,
});
const fields = (changes: Partial<OrderDraft>) => orderProblems(draft(changes)).map((item) => item.field);

describe("where an order is built", () => {
  it("proposes Novi when the selection has a recipe and by hand when it does not", () => {
    expect(orderDestination(draft())).toBe("novi");
    expect(orderDestination(draft({ byHand: true }))).toBe("astro");
    expect(orderDestination(draft({ design: "jardin-encantado", variant: "bosque-luminoso" }))).toBe("astro");
    expect(orderDestination(draft({ design: "rosa-ceremonial", variant: "tul-floral" }))).toBe("novi");
    expect(orderDestination(draft({ design: "rosa-ceremonial", variant: "ornamental" }))).toBe("astro");
    expect(orderDestination(draft({ design: "", variant: "" }))).toBeNull();
  });
  it("only assumes the variant of a design that has one", () => {
    expect(defaultVariant("vitral")).toBe("vidriera");
    expect(defaultVariant("rosa-ceremonial")).toBe("");
    expect(fields({ design: "rosa-ceremonial", variant: "", addons: [] })).toEqual(["variant"]);
    expect(fields({ design: "jardin-encantado", variant: "", addons: [] })).toEqual([]);
  });
});

describe("extras of an order", () => {
  it("offers what the template executes, everything by hand, and never what the design rules out", () => {
    expect(deliverableAddons(draft())).toEqual(["music", "photo-gallery", "novi-rsvp"]);
    expect(deliverableAddons(draft({ byHand: true }))).toEqual(["music", "photo-gallery", "novi-rsvp"]);
    const classic = { design: "vino-editorial", variant: "vino-tipografico" };
    expect(deliverableAddons(draft(classic))).toEqual(["novi-rsvp"]);
    expect(deliverableAddons(draft({ ...classic, byHand: true }))).toEqual(["music", "photo-gallery", "animated-envelope", "novi-rsvp"]);
  });
  it("stops an order with an extra that cannot be delivered", () => {
    const classic = { design: "vino-editorial", variant: "vino-tipografico", addons: ["music"] as const };
    expect(undeliverableAddons(draft(classic))).toEqual(["music"]);
    expect(orderProblems(draft(classic))).toEqual([{ field: "addons", message: "Decide qué hacer con Música." }]);
    expect(orderProblems(draft({ ...classic, byHand: true }))).toEqual([]);
  });
});

describe("price and payment to start", () => {
  it.each([
    ["full", "", 104700, { paymentMode: "full" }],
    ["half", "", 52350, { paymentMode: "half" }],
    ["custom", "30000", 30000, { paymentMode: "custom", customDeposit: 30000 }],
    ["none", "", 0, { paymentMode: "custom", customDeposit: 0 }],
  ] as const)("%s starts with the right amount and an existing payment mode", (payment, otherPayment, start, stored) => {
    const value = draft({ payment, otherPayment });
    expect(orderAmounts(value)).toEqual({ calculated: 104700, total: 104700, start });
    expect(orderScope(value)).toMatchObject(stored);
    expect(orderProblems(value)).toEqual([]);
    expect(buildOrderSnapshot(OrderScopeSchema.parse(orderScope(value))).payment).toEqual({ mode: stored.paymentMode, amount: start });
  });
  it("keeps an adjusted price only with its reason", () => {
    expect(orderAmounts(draft({ adjusting: true, agreed: "90000", payment: "half" }))).toEqual({ calculated: 104700, total: 90000, start: 45000 });
    expect(fields({ adjusting: true, agreed: "90000" })).toEqual(["reason"]);
    expect(fields({ adjusting: true, agreed: "" })).toEqual(["agreed"]);
    expect(orderScope(draft({ adjusting: true, agreed: "90000", reason: "Descuento" }))).toMatchObject({ agreedTotal: 90000, adjustmentReason: "Descuento" });
    expect(orderScope(draft({ adjusting: true, agreed: "104700" }))).not.toHaveProperty("adjustmentReason");
    expect(fields({ adjusting: true, agreed: "104700" })).toEqual([]);
  });
});

it("lists everything that is missing in the order of the screen", () => {
  expect(fields({ eventName: " ", design: "", variant: "", payment: "custom" })).toEqual(["name", "design", "payment"]);
  expect(fields({ eventSlug: "organizer" })).toEqual(["slug"]);
  expect(orderProblems(draft({ payment: "custom", otherPayment: "200000" })))
    .toEqual([{ field: "payment", message: "El valor para empezar no puede pasar del total, $104.700." }]);
});
