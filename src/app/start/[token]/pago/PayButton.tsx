"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { StartPaymentState } from "@/lib/actions/wompi-payment";

export function PayButton({ pay, label }: { pay: () => Promise<StartPaymentState>; label: string }) {
  const [state, action, pending] = useActionState<StartPaymentState>(pay, { error: null });
  return <form action={action} className="flex flex-col gap-3">
    <Button type="submit" size="lg" disabled={pending} className="min-h-12 w-full text-base">{pending ? "Abriendo Wompi…" : label}</Button>
    {state.error && <p role="alert" className="font-medium text-destructive">{state.error}</p>}
  </form>;
}
