"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { activateProjectOnboarding, getProjectActivationEvidence } from "@/lib/actions/project-onboarding-admin";
import { formatAddonPrice } from "@/lib/commercial/addons";
import { completePhone } from "@/lib/forms/phone";
import { orderTabHref } from "@/lib/orders/orderTabs";
import { whatsappUrl } from "@/lib/organizer/guests";
import { cn } from "@/lib/utils";

export type ConfirmedOrder = {
  projectId: string; eventName: string;
  /** The address the server kept, and the one that was asked for. */
  slug: string; requestedSlug: string;
  total: number; start: number;
};

const actionClass = "min-h-11 px-4";

/** What was agreed and the single step that follows, so the administrator does not have to look for it. */
export function OrderConfirmed({ order, client, phone }: { order: ConfirmedOrder; client: string; phone?: string | null }) {
  const [url, setUrl] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const formHref = orderTabHref(order.projectId, "datos", "formulario-privado");

  const enable = () => startTransition(async () => {
    setMessage("");
    try {
      const evidence = await getProjectActivationEvidence(order.projectId);
      if (!evidence.success) { setMessage(evidence.error); return; }
      const result = await activateProjectOnboarding({ projectId: order.projectId, expectedUpdatedAt: evidence.data.orderUpdatedAt });
      if (!result.success) setMessage(result.error);
      else if (result.data.path) setUrl(`${window.location.origin}${result.data.path}`);
      // An earlier link of this client stays valid; Novi cannot show it again.
      else setMessage(`El formulario quedó habilitado con el enlace que ${client} ya tenía. Si no lo encuentra, genera uno nuevo desde el pedido.`);
    } catch { setMessage("No pudimos habilitar el formulario. Abre el pedido y revisa su estado."); }
  });
  const whatsapp = url && phone ? whatsappUrl(completePhone(phone) ?? phone, `Hola, completa tu información aquí: ${url}`) : null;

  return <section aria-label="Pedido" className="space-y-5 rounded-xl border bg-card p-5">
    <div role="status">
      <h2 className="text-xl font-semibold">Pedido confirmado</h2>
      <p className="mt-1 break-words text-sm text-muted-foreground">{order.eventName}<br />invitanovi.com/{order.slug}</p>
      {order.slug !== order.requestedSlug && <p className="mt-1 text-sm">La dirección /{order.requestedSlug} ya estaba en uso, por eso cambió.</p>}
    </div>
    <dl className="space-y-1.5">
      <div className="flex justify-between gap-3"><dt>Total</dt><dd className="font-semibold tabular-nums">{formatAddonPrice(order.total)}</dd></div>
      <div className="flex justify-between gap-3"><dt>Para empezar</dt><dd className="font-semibold tabular-nums">{formatAddonPrice(order.start)}</dd></div>
    </dl>
    <div className="space-y-3 rounded-lg bg-muted p-4">
      {order.start > 0 ? <>
        <p className="font-semibold">Sigue: registrar el pago de {formatAddonPrice(order.start)}</p>
        <p className="text-sm text-muted-foreground">Después podrás enviarle el formulario a {client}.</p>
        <Link href={orderTabHref(order.projectId, "pagos")} className={cn(buttonVariants(), actionClass)}>Registrar pago</Link>
      </> : url ? <>
        <p className="font-semibold">Envíale el formulario a {client}</p>
        <p className="text-sm text-muted-foreground">Guarda el enlace, porque Novi no lo vuelve a mostrar completo.</p>
        <p className="break-all rounded-lg border bg-card px-3 py-2 font-mono text-sm">{url}</p>
        <div className="flex flex-wrap gap-2">
          {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" className={cn(buttonVariants(), actionClass)}>Enviar a {client} por WhatsApp</a>}
          <CopyButton value={url} label="Copiar enlace" className={cn(buttonVariants({ variant: "outline" }), actionClass)} />
        </div>
      </> : <>
        <p className="font-semibold">Sigue: habilitar el formulario de {client}</p>
        <p className="text-sm text-muted-foreground">No hay que registrar un pago para hacerlo.</p>
        <Button type="button" className={actionClass} disabled={pending} onClick={enable}>{pending ? "Habilitando…" : "Habilitar formulario"}</Button>
      </>}
      {message && <p role="alert" className="text-sm">{message}</p>}
    </div>
    <Link href={order.start > 0 || url ? `/admin/projects/${order.projectId}` : formHref} className={cn(buttonVariants({ variant: "outline" }), actionClass)}>Abrir pedido</Link>
  </section>;
}
