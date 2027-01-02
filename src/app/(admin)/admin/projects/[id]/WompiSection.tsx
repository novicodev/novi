"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkWompiTransaction, issuePaymentLink } from "@/lib/actions/payment-links";
import type { WompiAttempt, WompiPanel } from "@/lib/payments/types";
import { formatCopAmount } from "./PaymentSummaryCard";

const STATUS: Record<WompiAttempt["status"], { label: string; tone: string }> = {
  created: { label: "Sin terminar", tone: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" },
  pending: { label: "Por confirmar", tone: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200" },
  approved: { label: "Aprobado", tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
  declined: { label: "Rechazado", tone: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" },
  error: { label: "Falló", tone: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" },
  voided: { label: "Anulado o devuelto", tone: "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300" },
  review: { label: "Por revisar", tone: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" },
};
const TYPE: Record<WompiAttempt["paymentType"], string> = { deposit: "Anticipo", balance: "Saldo", full: "Pago completo" };
const when = (iso: string) => new Date(iso).toLocaleString("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).replace(/[\u00a0\u202f]/g, " ");

const primary = "rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900";
const secondary = "rounded-lg border bg-white px-3 py-2 text-sm hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900";

export const paymentLinkMessage = (url: string) => `Hola, aquí puedes ver tu pedido y pagarlo: ${url} Después del pago, en ese mismo enlace nos cuentas los datos de tu evento.`;

export function WompiSection({ projectId, panel, error }: { projectId: string; panel: WompiPanel | null; error: string | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);
  const [transactionId, setTransactionId] = useState("");
  if (error) return <section aria-label="Cobro con Wompi" className="rounded-xl bg-card p-5 ring-1 ring-foreground/10"><h2 className="text-sm font-semibold">Cobro con Wompi</h2><p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p></section>;
  if (!panel) return null;

  const issue = () => startTransition(async () => {
    setMessage(null);
    const result = await issuePaymentLink({ projectId, expectedVersion: panel.version });
    setConfirming(false);
    setMessage(result.success ? { text: panel.version ? "Enlace nuevo listo. El anterior ya no funciona." : "Enlace listo.", failed: false } : { text: result.error, failed: true });
    router.refresh();
  });
  const copy = async () => {
    try { await navigator.clipboard.writeText(panel.url!); setMessage({ text: "Enlace copiado.", failed: false }); }
    catch { setMessage({ text: "No se pudo copiar. Selecciona el enlace y cópialo a mano.", failed: true }); }
  };
  const check = (id: string) => startTransition(async () => {
    setMessage(null);
    const result = await checkWompiTransaction({ projectId, transactionId: id });
    setMessage(result.success ? { text: result.data.message, failed: false } : { text: result.error, failed: true });
    if (result.success) setTransactionId("");
    router.refresh();
  });

  return (
    <section aria-label="Cobro con Wompi" className="space-y-4 rounded-xl bg-card p-5 ring-1 ring-foreground/10">
      <div>
        <h2 className="text-sm font-semibold">Cobro con Wompi{panel.test && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">Modo de prueba</span>}</h2>
        <p className="mt-1 text-xs text-zinc-500">{!panel.payable ? "Confirma primero el pedido, su precio y sus extras."
          : panel.due > 0 ? `El cliente pagaría ahora ${formatCopAmount(panel.due)}. El valor sale siempre del pedido. Al pagar, ese mismo enlace le muestra el formulario.` : "Este pedido no tiene un valor pendiente."}</p>
      </div>

      {!panel.legalReady && <p role="alert" className="text-sm text-red-700 dark:text-red-300">Tus clientes todavía no pueden pagar: faltan tus datos legales. El resumen del admin dice cuáles.</p>}
      {panel.url && <p className="break-all rounded-lg border bg-zinc-50 p-3 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900">{panel.url}</p>}
      {panel.version > 0 && !panel.url && <p className="text-sm text-amber-700 dark:text-amber-300">El enlace actual ya no se puede mostrar. Genera uno nuevo.</p>}
      {confirming && <p role="alert" className="text-sm text-amber-700 dark:text-amber-300">El enlace anterior dejará de funcionar y tendrás que mandarle este al cliente.</p>}
      <div className="flex flex-wrap gap-2">
        {panel.url && <>
          <button type="button" onClick={copy} className={primary}>Copiar enlace de pago</button>
          <a href={`https://wa.me/?text=${encodeURIComponent(paymentLinkMessage(panel.url))}`} target="_blank" rel="noreferrer" className={secondary}>Enviar por WhatsApp</a>
        </>}
        {!panel.version ? <button type="button" disabled={pending || !panel.payable || panel.due <= 0} onClick={issue} className={primary}>Crear enlace de pago</button>
          : confirming ? <><button type="button" disabled={pending} onClick={issue} className={secondary}>Sí, generar otro</button><button type="button" onClick={() => setConfirming(false)} className="px-3 py-2 text-xs underline">Cancelar</button></>
          : <button type="button" disabled={pending || !panel.payable} onClick={() => setConfirming(true)} className={secondary}>Generar enlace nuevo</button>}
      </div>
      <p role="status" className={message?.failed ? "text-sm text-red-700 dark:text-red-300" : "text-sm text-zinc-600 dark:text-zinc-400"}>{message?.text}</p>

      {panel.attempts.length > 0 && <div>
        <h3 className="text-xs font-medium">Últimos intentos</h3>
        <ul className="mt-2 divide-y dark:divide-zinc-800">
          {panel.attempts.map((attempt) => <li key={attempt.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-xs">
            <span>{TYPE[attempt.paymentType]} · {formatCopAmount(attempt.amount)} · {when(attempt.createdAt)}{attempt.transactionId && <span className="block break-all text-zinc-500">Transacción {attempt.transactionId}</span>}
              {attempt.status === "review" && <span className="block text-red-700 dark:text-red-300">Wompi cobró {attempt.reportedAmount === null ? "otro valor" : formatCopAmount(attempt.reportedAmount)}. No cuenta como pagado: revísalo en Wompi y genera un enlace nuevo.</span>}</span>
            <span className="flex items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 font-medium ${STATUS[attempt.status].tone}`}>{STATUS[attempt.status].label}</span>
              {attempt.status === "pending" && attempt.transactionId && <button type="button" disabled={pending} onClick={() => check(attempt.transactionId!)} className="underline">Consultar</button>}
            </span>
          </li>)}
        </ul>
      </div>}

      {panel.version > 0 && <details className="text-xs">
        <summary className="cursor-pointer">¿Falta un pago que sí ves en Wompi?</summary>
        <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); check(transactionId.trim()); }}>
          <label className="flex min-w-0 flex-1 flex-col gap-1">Número de transacción<input value={transactionId} onChange={(event) => setTransactionId(event.target.value)} maxLength={100} required className="h-9 rounded-lg border bg-transparent px-2 dark:border-zinc-700" /></label>
          <button type="submit" disabled={pending} className={secondary}>Consultar</button>
        </form>
      </details>}
    </section>
  );
}
