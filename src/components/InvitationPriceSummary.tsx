import { formatAddonPrice, type CommercialAddonId } from "@/lib/commercial/addons";
import { invitationSelectionPrice } from "@/lib/commercial/pricing";

export function InvitationPriceSummary({ addons }: { addons: readonly CommercialAddonId[] }) {
  const price = invitationSelectionPrice(addons);
  return (
    <dl aria-label="Precio de tu selección" aria-live="polite" aria-atomic="true" className="flex flex-col gap-2 text-sm">
      <div className="flex justify-between gap-3"><dt>Invitación base</dt><dd className="shrink-0">{formatAddonPrice(price.base)}</dd></div>
      <div className="flex justify-between gap-3"><dt>Extras</dt><dd className="shrink-0">{formatAddonPrice(price.extras)}</dd></div>
      <div className="mt-1 flex justify-between gap-3 border-t border-[var(--line)] pt-3 font-medium"><dt>Total</dt><dd className="shrink-0">{formatAddonPrice(price.total)}</dd></div>
    </dl>
  );
}
