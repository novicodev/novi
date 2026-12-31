import { formatAddonPrice, type CommercialAddonId } from "@/lib/commercial/addons";
import { commercialPriceEvidence } from "@/lib/commercial/pricing";
import type { RequestQuote } from "@/lib/commercial/quote";

export function InvitationPriceSummary({ designId, addons, quote }: { designId?: string; addons: readonly CommercialAddonId[]; quote?: RequestQuote }) {
  const price = quote ?? commercialPriceEvidence(designId, addons);
  return (
    <dl aria-label="Precio de tu selección" aria-live="polite" aria-atomic="true" className="flex flex-col gap-2">
      <div className="flex justify-between gap-3"><dt>Invitación base</dt><dd className="shrink-0">{formatAddonPrice(price.base.price)}</dd></div>
      {price.addons.map((addon) => <div key={addon.id} className="flex justify-between gap-3"><dt>{addon.name}</dt><dd className="shrink-0">{formatAddonPrice(addon.price)}</dd></div>)}
      {!price.addons.length && <div className="flex justify-between gap-3"><dt>Extras</dt><dd>Sin servicios adicionales</dd></div>}
      <div className="mt-1 flex justify-between gap-3 border-t border-[var(--line)] pt-3 text-[1.125em] font-semibold"><dt>Total</dt><dd className="shrink-0">{formatAddonPrice(price.total)}</dd></div>
    </dl>
  );
}
