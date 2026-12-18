import type { DerivedOrderStatus, OrderStatus } from "@/lib/orders/orderStatus";

const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  pending_payment: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  collecting_data: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  in_design: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  in_review: "bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-300",
  published: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

export function OrderStatusBadge({ status, className = "" }: { status: DerivedOrderStatus | null; className?: string }) {
  if (!status) return null;
  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      <span
        data-order-status={status.status}
        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${ORDER_STATUS_STYLES[status.status]}`}
      >
        {status.label}
      </span>
      {status.hasUnpublishedChanges && (
        <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/30 dark:text-amber-200 dark:ring-amber-900">
          Cambios sin publicar
        </span>
      )}
    </span>
  );
}
