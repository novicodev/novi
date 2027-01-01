import { describe, expect, it } from "vitest";
import { buildOrderSnapshot, OrderScopeSchema } from "./order";
import { noviAddonIds } from "./delivery";
import { offeredAddons } from "./eligibility";
import { buildRequestQuote } from "./quote";

const scope = {
  eventName: "XV sintético", catalogDesignId: "rosa-ceremonial", variantSlug: "tul-floral",
  confirmedAddonIds: [] as ("music" | "novi-rsvp")[],
  delivery: { destination: "novi", release: { implementationKey: "rosa-ceremonial", version: 1 } },
} as const;

describe("deliverable commercial scope", () => {
  it.each([["vino-editorial", "vino-tipografico"], ["rosa-ceremonial", "tul-floral"], ["xv-romantico", "jardin-floral"]])("confirms only effective Novi addons while preserving public intent for %s", (design, variant) => {
    expect(noviAddonIds(design, variant)).toEqual(["novi-rsvp"]);
    for (const addon of ["music", "photo-gallery", "animated-envelope"] as const) {
      expect(buildRequestQuote(design, variant, [addon]).addons.map((item) => item.id)).toEqual([addon]);
      expect(OrderScopeSchema.safeParse({ ...scope, catalogDesignId: design, variantSlug: variant,
        delivery: { destination: "novi", release: { implementationKey: design, version: 1 } }, confirmedAddonIds: [addon] }).success).toBe(false);
    }
  });
  it.each([["hilo-azul", "bordado"], ["vitral", "vidriera"], ["jardin-de-papel", "recorte"], ["dalia-coral", "flor-gigante"], ["noche-encantada", "medianoche"], ["olivo", "papeleria"], ["azahar", "tallada"]] as const)("offers for %s exactly the extras its template delivers", (design, variant) => {
    const all = ["music", "photo-gallery", "novi-rsvp"] as const;
    expect(offeredAddons(design).map(({ id }) => id)).toEqual(all);
    expect(noviAddonIds(design, variant)).toEqual(all);
    const quote = buildRequestQuote(design, variant, all);
    expect(quote.total).toBe(79900 + 9900 + 14900 + 29900);
    const order = { ...scope, catalogDesignId: design, variantSlug: variant, confirmedAddonIds: [...all], delivery: { destination: "novi", release: { implementationKey: design, version: 1 } } } as const;
    expect(buildOrderSnapshot({ ...order, confirmedAddonIds: [...all] })).toMatchObject({ design: { id: design }, variant: { id: variant }, basePrice: 79900, calculatedTotal: quote.total });
    expect(() => buildRequestQuote(design, variant, ["animated-envelope"])).toThrow();
    expect(OrderScopeSchema.safeParse({ ...order, confirmedAddonIds: ["animated-envelope"] }).success).toBe(false);
  });
  it("requires explicit destination and exact compatible recipe without fallback", () => {
    for (const changes of [{ delivery: undefined }, { variantSlug: undefined },
      { delivery: { destination: "novi", release: { implementationKey: "rosa-ceremonial", version: 2 } } },
      { variantSlug: "retrato-suave" }, { catalogDesignId: "tierra-editorial", variantSlug: "tinta-y-piedra" }]) {
      expect(OrderScopeSchema.safeParse({ ...scope, ...changes }).success).toBe(false);
    }
  });
  it("keeps base and Novi RSVP prices and pins commercial identity", () => {
    expect(buildOrderSnapshot({ ...scope, confirmedAddonIds: ["novi-rsvp"] })).toMatchObject({
      variant: { id: "tul-floral" }, delivery: scope.delivery, calculatedTotal: 89800,
      payment: { amount: 89800 }, addons: [{ id: "novi-rsvp" }],
    });
  });
  it("does not infer Astro from pending recipe or demo metadata", () => {
    expect(noviAddonIds("tierra-editorial", "tinta-y-piedra")).toEqual([]);
    expect(OrderScopeSchema.safeParse({ ...scope, catalogDesignId: "tierra-editorial", variantSlug: "tinta-y-piedra", delivery: { destination: "astro" } }).success).toBe(true);
    expect(OrderScopeSchema.safeParse({ ...scope, delivery: { destination: "astro" }, confirmedAddonIds: ["music"] }).success).toBe(true);
    expect(OrderScopeSchema.safeParse({ ...scope, delivery: { destination: "astro", availabilityEvidence: "Revisión operativa sintética: música probada para este diseño y variante." }, confirmedAddonIds: ["music"] }).success).toBe(true);
  });
  it("rejects disabled selections and forged availability claims for Novi", () => {
    expect(OrderScopeSchema.safeParse({ ...scope, catalogDesignId: "luz-de-gracia", variantSlug: "arco-eucaristico", delivery: { destination: "astro" } }).success).toBe(false);
    expect(OrderScopeSchema.safeParse({ ...scope, delivery: { ...scope.delivery, availabilityEvidence: "force music" }, confirmedAddonIds: ["music"] }).success).toBe(false);
  });
});
