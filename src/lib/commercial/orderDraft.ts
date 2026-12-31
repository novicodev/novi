import { productionManifestForSelection } from "@/invitations/runtime/productionSettings";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { EventSlugSchema } from "@/lib/validation/event-slug";
import { COMMERCIAL_ADDONS, formatAddonPrice, type CommercialAddonId } from "./addons";
import { noviAddonIds } from "./delivery";
import { OrderScopeSchema, paymentToStart, type PaymentMode } from "./order";
import { invitationSelectionPrice } from "./pricing";

/** "none" is only a clearer way to choose a custom payment of zero; it is stored as `custom` with 0. */
export type StartPayment = PaymentMode | "none";

/** What the administrator is reviewing before confirming, as typed on the screen. */
export type OrderDraft = {
  eventName: string;
  eventSlug: string;
  design: string;
  variant: string;
  /** The administrator asked to build it by hand although Novi has a recipe. */
  byHand: boolean;
  addons: readonly CommercialAddonId[];
  payment: StartPayment;
  /** Digits only; empty means it has not been typed. */
  otherPayment: string;
  adjusting: boolean;
  agreed: string;
  reason: string;
};

const recipeVariant = (design: string) =>
  getPortfolioFamily(design)?.variants.find((item) => productionManifestForSelection(design, item.slug))?.slug ?? null;

/** The only variant of a design needs no choice. With several, none is assumed. */
export const defaultVariant = (design: string) => {
  const variants = getPortfolioFamily(design)?.variants ?? [];
  return variants.length === 1 ? variants[0].slug : "";
};

/** Novi can build this selection, or could once its variant is chosen. */
export function noviCanBuild(design: string, variant: string): boolean {
  return variant ? productionManifestForSelection(design, variant) !== null : recipeVariant(design) !== null;
}

/** Proposed from the existing recipes; by hand is always possible and is what remains without a recipe. */
export function orderDestination({ design, variant, byHand }: Pick<OrderDraft, "design" | "variant" | "byHand">): "novi" | "astro" | null {
  if (!design) return null;
  return !byHand && noviCanBuild(design, variant) ? "novi" : "astro";
}

/** Extras that this selection can deliver where it is going to be built. */
export function deliverableAddons(draft: Pick<OrderDraft, "design" | "variant" | "byHand">): CommercialAddonId[] {
  const never = getPortfolioFamily(draft.design)?.unavailableAddons ?? [];
  const novi = orderDestination(draft) === "novi" ? noviAddonIds(draft.design, draft.variant || recipeVariant(draft.design)!) : null;
  return COMMERCIAL_ADDONS.map(({ id }) => id).filter((id) => !never.includes(id) && (!novi || novi.includes(id)));
}

export function undeliverableAddons(draft: Pick<OrderDraft, "design" | "variant" | "byHand" | "addons">): CommercialAddonId[] {
  const possible = deliverableAddons(draft);
  return draft.addons.filter((id) => !possible.includes(id));
}

const amount = (digits: string) => (digits === "" ? null : Number(digits));

export function orderAmounts(draft: Pick<OrderDraft, "design" | "addons" | "adjusting" | "agreed" | "payment" | "otherPayment">) {
  const calculated = invitationSelectionPrice(draft.design || null, draft.addons).total;
  const total = draft.adjusting ? amount(draft.agreed) : calculated;
  const start = total === null ? null
    : draft.payment === "none" ? 0 : paymentToStart(total, draft.payment, amount(draft.otherPayment));
  return { calculated, total, start };
}

/** The exact input of `convertServiceRequest`, without the identity and revision of the request. */
export function orderScope(draft: OrderDraft) {
  const { calculated, total } = orderAmounts(draft);
  const destination = orderDestination(draft);
  const custom = draft.payment === "custom" || draft.payment === "none";
  return {
    eventName: draft.eventName,
    catalogDesignId: draft.design,
    variantSlug: draft.variant || null,
    confirmedAddonIds: [...draft.addons],
    delivery: destination === "novi"
      ? { destination, release: productionManifestForSelection(draft.design, draft.variant)?.release }
      : { destination },
    agreedTotal: draft.adjusting ? total : null,
    ...(draft.adjusting && total !== calculated ? { adjustmentReason: draft.reason } : {}),
    paymentMode: custom ? "custom" as const : draft.payment,
    ...(custom ? { customDeposit: draft.payment === "none" ? 0 : amount(draft.otherPayment) } : {}),
  };
}

export type OrderProblem = {
  field: "name" | "slug" | "design" | "variant" | "addons" | "payment" | "agreed" | "reason" | "scope";
  message: string;
};

/** Everything that still prevents confirming, in the order of the screen. The server validates it all again. */
export function orderProblems(draft: OrderDraft): OrderProblem[] {
  const problems: OrderProblem[] = [];
  const add = (field: OrderProblem["field"], message: string) => problems.push({ field, message });
  const { calculated, total } = orderAmounts(draft);
  if (draft.eventName.trim().length < 2) add("name", "Escribe el nombre del evento.");
  else {
    const slug = EventSlugSchema.safeParse(draft.eventSlug);
    if (!slug.success) add("slug", slug.error.issues[0].message);
  }
  if (!draft.design) add("design", "Elige el diseño.");
  else if (!draft.variant && orderDestination(draft) === "novi") add("variant", "Elige la versión del diseño.");
  const missing = undeliverableAddons(draft);
  if (missing.length) add("addons", `Decide qué hacer con ${addonNames(missing)}.`);
  if (draft.adjusting && total === null) add("agreed", "Escribe el precio acordado.");
  else if (draft.adjusting && total !== calculated && draft.reason.trim().length < 3) add("reason", "Escribe el motivo del ajuste.");
  if (draft.payment === "custom") {
    if (draft.otherPayment === "") add("payment", "Escribe el valor para empezar.");
    else if (total !== null && Number(draft.otherPayment) > total) add("payment", `El valor para empezar no puede pasar del total, ${formatAddonPrice(total)}.`);
  }
  if (!problems.length) {
    const scope = OrderScopeSchema.safeParse(orderScope(draft));
    if (!scope.success) add("scope", scope.error.issues[0].message);
  }
  return problems;
}

/** "Música, Galería de fotos y Sobre animado". */
export function addonNames(ids: readonly CommercialAddonId[]): string {
  return new Intl.ListFormat("es", { type: "conjunction" }).format(COMMERCIAL_ADDONS.filter(({ id }) => ids.includes(id)).map(({ name }) => name));
}
