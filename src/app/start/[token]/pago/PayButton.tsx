"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { StartPaymentState } from "@/lib/actions/wompi-payment";

export type PayAction = (previous: StartPaymentState, form: FormData) => Promise<StartPaymentState>;

export function PayButton({ pay, label }: { pay: PayAction; label: string }) {
  const [state, action, pending] = useActionState<StartPaymentState, FormData>(pay, { error: null });
  return <form action={action} className="flex flex-col gap-3">
    <div className="flex min-h-11 items-start gap-3">
      <input id="accept-terms" name="terms" type="checkbox" required className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]" />
      <p><label htmlFor="accept-terms">Soy mayor de edad y acepto las condiciones de venta.</label> <Link href="/condiciones" target="_blank" className="underline underline-offset-4">Leer las condiciones</Link></p>
    </div>
    <Button type="submit" size="lg" disabled={pending} className="min-h-12 w-full text-base">{pending ? "Abriendo Wompi…" : label}</Button>
    {state.error && <p role="alert" className="font-medium text-destructive">{state.error}</p>}
  </form>;
}
