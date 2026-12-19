import Link from "next/link";
import { ORDER_PROGRESS_STEPS } from "@/lib/orders/orderHeader";
import { orderStatusListHref, type OrderProgressStatus } from "@/lib/orders/orderList";

/** Five counters, one per step of the single order status, each linked to the filtered list (#378). */
export function OrderStatusCounters({ counts }: { counts: Record<OrderProgressStatus, number> }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {ORDER_PROGRESS_STEPS.map((step) => (
        <Link
          key={step.status}
          href={orderStatusListHref(step.status)}
          data-order-status-counter={step.status}
          className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 transition hover:bg-accent/50 hover:ring-foreground/20"
        >
          <p className="text-xs font-medium text-muted-foreground">{step.label}</p>
          <p data-count className="mt-1 text-2xl font-semibold">{counts[step.status]}</p>
        </Link>
      ))}
    </div>
  );
}
