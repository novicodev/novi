"use client";

import { useEffect } from "react";
import { trackContact, trackPersistedLead } from "@/lib/analytics/pixel";
import { trackPublicEvent } from "@/lib/analytics/browser";
import { buttonVariants } from "@/components/ui/button";
import { InvitationPriceSummary } from "@/components/InvitationPriceSummary";
import { formatAddonPrice } from "@/lib/commercial/addons";
import type { RequestQuote } from "@/lib/commercial/quote";

export function RequestSuccess({ reference, quote, whatsappUrl, leadEventId }: {
  reference: string; quote: RequestQuote | null; whatsappUrl?: string; leadEventId?: string;
}) {
  useEffect(() => { if (leadEventId) trackPersistedLead(leadEventId); }, [leadEventId]);
  return (
    <div role="status" className="flex flex-col gap-6 border-t border-[var(--line)] pt-8">
      <h2 className="text-2xl font-medium">Recibimos tu solicitud</h2>
      <p className="break-words text-sm text-[var(--muted-warm)]">Referencia: {reference}</p>
      {quote ? <section aria-label="Cotización guardada" className="flex flex-col gap-4 rounded-xl border border-[var(--line)] p-5">
        <p className="font-medium">{quote.design.name} · {quote.variant.name}</p>
        <InvitationPriceSummary addons={[]} quote={quote} />
        <p className="text-sm text-[var(--muted-warm)]">Total cotizado: {formatAddonPrice(quote.total)} {quote.currency}</p>
      </section> : <p>Total cotizado: Por confirmar</p>}
      <p>La disponibilidad final de los extras está sujeta a confirmación administrativa.</p>
      <p>{whatsappUrl ? "Continúa por WhatsApp con esta cotización para acordar el pedido y el pago." : "Te contactaremos por el canal que elegiste para acordar el pedido y el pago. Conserva tu referencia."} Después de confirmar el pago o anticipo acordado, habilitaremos tu formulario privado para los datos de producción.</p>
      {whatsappUrl && <a className={buttonVariants({ size: "lg", className: "min-h-12 w-full" })} onClick={() => {
        const occurrenceId = crypto.randomUUID();
        trackPublicEvent({ name: "WhatsAppClick", occurrenceId, payload: { reference } });
        trackContact(occurrenceId);
      }} href={whatsappUrl} target="_blank" rel="noopener noreferrer">Continuar por WhatsApp</a>}
    </div>
  );
}
