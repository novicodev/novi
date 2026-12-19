import Link from "next/link";
import type { DerivedOrderStatus } from "@/lib/orders/orderStatus";
import { ORDER_PROGRESS_STEPS, orderProgressIndex, type OrderNextAction } from "@/lib/orders/orderHeader";
import { OrderStatusBadge } from "./OrderStatusBadge";

/** Fixed order header (#374): client, event, five-step bar and one next action. */
export function OrderHeader({ customerName, slug, eventHeadline, status, action, conversationUrl = null }: {
  customerName: string | null;
  slug: string;
  eventHeadline: string;
  status: DerivedOrderStatus | null;
  action: OrderNextAction | null;
  /** Chatwoot contact page, when the customer's WhatsApp is linked (#387). */
  conversationUrl?: string | null;
}) {
  const current = orderProgressIndex(status?.status ?? null);
  const actionClass = "inline-flex shrink-0 items-center rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900";

  return (
    <header className="sticky top-0 z-20 -mx-1 rounded-xl bg-card/95 p-4 ring-1 ring-foreground/10 backdrop-blur">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-xl font-semibold tracking-tight">{customerName ?? `/${slug}`}</h1>
          <p className="mt-0.5 text-sm text-zinc-500">
            {eventHeadline}
            {customerName ? <span className="ml-2 break-all font-mono text-xs">/{slug}</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {conversationUrl ? (
            <a data-conversation-link href={conversationUrl} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center rounded-xl px-4 py-2 text-sm font-medium ring-1 ring-foreground/15 hover:bg-zinc-100 dark:hover:bg-zinc-800">Abrir conversación</a>
          ) : null}
          {action ? (
            action.external ? (
              <a data-next-action href={action.href} target="_blank" rel="noreferrer" className={actionClass}>{action.label}</a>
            ) : (
              <Link data-next-action href={action.href} className={actionClass}>{action.label}</Link>
            )
          ) : null}
        </div>
      </div>

      {status === null ? (
        <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">No pudimos calcular el estado del pedido. Recarga antes de operar.</p>
      ) : current === -1 ? (
        <OrderStatusBadge status={status} className="mt-3" />
      ) : (
        <>
          <ol aria-label="Estado del pedido" className="mt-4 grid grid-cols-5 gap-1">
            {ORDER_PROGRESS_STEPS.map((step, index) => {
              const state = index < current ? "done" : index === current ? "current" : "pending";
              return (
                <li key={step.status} aria-current={state === "current" ? "step" : undefined} data-step-state={state} className="flex flex-col gap-1.5">
                  <span className={`h-1.5 rounded-full ${state === "pending" ? "bg-zinc-200 dark:bg-zinc-700" : state === "done" ? "bg-emerald-500" : "bg-zinc-900 dark:bg-white"}`} />
                  <span className={`text-[11px] leading-tight ${state === "current" ? "font-semibold text-zinc-900 dark:text-white" : "text-zinc-500"}`}>{step.label}</span>
                </li>
              );
            })}
          </ol>
          {status.hasUnpublishedChanges ? <OrderStatusBadge status={status} className="mt-2" /> : null}
        </>
      )}
    </header>
  );
}
