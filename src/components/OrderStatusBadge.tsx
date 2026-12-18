import type { OrderStatus, OrderStatusKey } from "@/lib/orders/orderStatus";

const STYLES: Record<OrderStatusKey, string> = {
  pending_payment: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  collecting_data: "bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300",
  in_design: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  in_review: "bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-300",
  published: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
  cancelled: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

/** The single visible order status (#373), plus the unpublished-changes flag. */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5" data-testid="order-status">
      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[status.key]}`}>{status.label}</span>
      {status.hasUnpublishedChanges ? (
        <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/30 dark:text-amber-200 dark:ring-amber-900">
          Cambios sin publicar
        </span>
      ) : null}
    </span>
  );
}
