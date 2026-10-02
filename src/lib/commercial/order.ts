import { z } from "zod";
import { getPortfolioFamily, portfolioFamilySlugs } from "@/lib/portfolio/catalog";
import { SetProjectAgreedTotalSchema } from "@/lib/validation/project-agreed-total";
import { COMMERCIAL_ADDONS, CommercialAddonSelectionSchema } from "./addons";
import { BASE_INVITATION, invitationSelectionPrice } from "./pricing";

export const PAYMENT_MODES = ["full", "half", "custom"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const OrderScopeSchema = z.object({
  eventName: z.string().trim().min(2).max(100),
  catalogDesignId: z.enum(portfolioFamilySlugs),
  confirmedAddonIds: CommercialAddonSelectionSchema,
  agreedTotal: SetProjectAgreedTotalSchema.shape.total.default(null),
  adjustmentReason: z.string().trim().min(3).max(500).optional(),
  paymentMode: z.enum(PAYMENT_MODES).default("full"),
  customDeposit: SetProjectAgreedTotalSchema.shape.total.optional(),
}).strict().superRefine((scope, context) => {
  if (!CommercialAddonSelectionSchema.safeParse(scope.confirmedAddonIds).success) return;
  const calculated = invitationSelectionPrice(scope.confirmedAddonIds).total;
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

/** Both public and admin use the same base product; the design owns identity. */
export function buildOrderSnapshot(input: z.input<typeof OrderScopeSchema>) {
  const scope = OrderScopeSchema.parse(input);
  const design = getPortfolioFamily(scope.catalogDesignId)!;
  const calculatedTotal = invitationSelectionPrice(scope.confirmedAddonIds).total;
  const agreedTotal = scope.agreedTotal ?? calculatedTotal;
  return {
    version: 1,
    design: { id: design.slug, name: design.name },
    base: { ...BASE_INVITATION },
    basePrice: BASE_INVITATION.price,
    addons: COMMERCIAL_ADDONS.filter((addon) => scope.confirmedAddonIds.includes(addon.id))
      .map(({ id, name, price, currency }) => ({ id, name, price, currency })),
    calculatedTotal,
    agreedTotal,
    adjustmentReason: agreedTotal === calculatedTotal ? null : scope.adjustmentReason!,
    currency: BASE_INVITATION.currency,
    payment: { mode: scope.paymentMode, amount: paymentToStart(agreedTotal, scope.paymentMode, scope.customDeposit) },
  };
}
