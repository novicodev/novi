import { z } from "zod";
import { getPortfolioFamily, portfolioFamilySlugs, portfolioVariantSlugs } from "@/lib/portfolio/catalog";
import { SetProjectAgreedTotalSchema } from "@/lib/validation/project-agreed-total";
import { CommercialAddonSelectionSchema } from "./addons";
import { DeliverySchema, deliverySelectionError } from "./delivery";
import { commercialPriceEvidence, invitationSelectionPrice } from "./pricing";

export const PAYMENT_MODES = ["full", "half", "custom"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const OrderScopeInputSchema = z.object({
  eventName: z.string().trim().min(2, "Escribe un nombre de evento de al menos 2 caracteres").max(100),
  catalogDesignId: z.enum(portfolioFamilySlugs, { error: "Selecciona un diseño comercial disponible" }),
  confirmedAddonIds: CommercialAddonSelectionSchema,
  variantSlug: z.enum(portfolioVariantSlugs).nullable().optional(),
  delivery: DeliverySchema,
  agreedTotal: SetProjectAgreedTotalSchema.shape.total.default(null),
  adjustmentReason: z.string().trim().min(3).max(500).optional(),
  paymentMode: z.enum(PAYMENT_MODES).default("full"),
  customDeposit: SetProjectAgreedTotalSchema.shape.total.optional(),
}).strict();

export const OrderScopeSchema = OrderScopeInputSchema.superRefine((scope, context) => {
  if (!CommercialAddonSelectionSchema.safeParse(scope.confirmedAddonIds).success) return;
  const selectionError = deliverySelectionError(scope.catalogDesignId, scope.variantSlug, scope.confirmedAddonIds, scope.delivery);
  if (selectionError) context.addIssue({ code: "custom", path: ["delivery"], message: selectionError });
  const calculated = invitationSelectionPrice(scope.catalogDesignId, scope.confirmedAddonIds).total;
  const agreed = scope.agreedTotal ?? calculated;
  if (agreed !== calculated && !scope.adjustmentReason) {
    context.addIssue({ code: "custom", path: ["adjustmentReason"], message: "Indica el motivo del ajuste" });
  }
  if (scope.paymentMode === "custom" && (scope.customDeposit == null || scope.customDeposit > agreed)) {
    context.addIssue({ code: "custom", path: ["customDeposit"], message: "El pago para iniciar debe estar entre cero y el total" });
  }
});

export function paymentToStart(total: number, mode: PaymentMode, custom: number | null = null) {
  return mode === "full" ? total : mode === "half" ? Math.ceil(total / 2) : custom;
}

/** Both public and admin use the same base product; the design owns identity and sets its price. */
export function buildOrderSnapshot(input: z.input<typeof OrderScopeSchema>) {
  const scope = OrderScopeSchema.parse(input);
  const design = getPortfolioFamily(scope.catalogDesignId)!;
  const calculatedTotal = invitationSelectionPrice(scope.catalogDesignId, scope.confirmedAddonIds).total;
  const agreedTotal = scope.agreedTotal ?? calculatedTotal;
  const { base, addons, currency } = commercialPriceEvidence(design.slug, scope.confirmedAddonIds);
  return {
    version: 1,
    design: { id: design.slug, name: design.name },
    variant: scope.variantSlug ? { id: scope.variantSlug, name: design.variants.find((variant) => variant.slug === scope.variantSlug)!.name } : null,
    delivery: scope.delivery,
    base,
    basePrice: base.price,
    addons,
    calculatedTotal,
    agreedTotal,
    adjustmentReason: agreedTotal === calculatedTotal ? null : scope.adjustmentReason!,
    currency,
    payment: { mode: scope.paymentMode, amount: paymentToStart(agreedTotal, scope.paymentMode, scope.customDeposit) },
  };
}
