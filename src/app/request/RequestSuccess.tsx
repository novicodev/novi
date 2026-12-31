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
    <div role="status" className="onboarding-form-section flex flex-col gap-6">
      <h2 className="onboarding-form-section-title">Recibimos tu solicitud</h2>
      <p className="break-words text-[var(--muted-warm)]">Referencia: {reference}</p>
      {quote ? <section aria-label="Cotización guardada" className="flex flex-col gap-4 rounded-xl border border-[var(--line)] bg-card p-5">
        <p className="font-medium">{quote.design.name} · {quote.variant.name}</p>
        <InvitationPriceSummary addons={[]} quote={quote} />
        <p className="text-[var(--muted-warm)]">Total cotizado: {formatAddonPrice(quote.total)} {quote.currency}</p>
      </section> : <p>Total cotizado: Por confirmar</p>}
      <p>Confirmaremos contigo los detalles y los extras que hayas elegido.</p>
      <p>{whatsappUrl ? "Continúa por WhatsApp con esta cotización para acordar el pedido y el pago." : "Te contactaremos por el canal que elegiste para acordar el pedido y el pago. Conserva tu referencia."} Después de confirmar el pago o anticipo acordado, habilitaremos tu formulario privado para los datos de producción.</p>
      {whatsappUrl && <a className={buttonVariants({ size: "lg", className: "min-h-12 w-full" })} onClick={() => {
        const occurrenceId = crypto.randomUUID();
        trackPublicEvent({ name: "WhatsAppClick", occurrenceId, payload: { reference } });
        trackContact(occurrenceId);
      }} href={whatsappUrl} target="_blank" rel="noopener noreferrer">Continuar por WhatsApp</a>}
    </div>
  );
}
