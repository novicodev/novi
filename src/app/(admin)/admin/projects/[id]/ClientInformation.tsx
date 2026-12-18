"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { AnswerSummarySection } from "@/lib/onboarding/answer-summary";
import type { ActionResult } from "@/lib/actions/events";

export function ClientInformation({ information, correctionHref }: { information: ActionResult<AnswerSummarySection[] | null>; correctionHref?: string }) {
  const router = useRouter();
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-5 ring-1 ring-foreground/10">
      <h2 className="text-sm font-semibold">Información del cliente</h2>
      {!information.success ? <div role="alert"><p>{information.error}</p><Button variant="outline" onClick={() => router.refresh()}>Reintentar consulta</Button></div> : information.data === null ? <p>Sin evento registrado.</p> : (
        information.data.map((section) => <section key={section.id} className="flex flex-col gap-2">
          <h3 className="font-medium">{section.label}</h3>
          <dl className="grid min-w-0 gap-3 sm:grid-cols-2">{section.rows.map((row) => <div key={row.id} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{row.label}</dt>
            <dd className="whitespace-pre-wrap break-words text-sm">{row.value}</dd>
          </div>)}</dl>
        </section>)
      )}
      {correctionHref && <Link className="text-sm underline" href={correctionHref}>Corregir información</Link>}
    </section>
  );
}
