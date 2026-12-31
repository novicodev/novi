"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ProjectEventCorrection } from "@/app/(admin)/admin/events/[id]/edit/ProjectEventCorrection";
import type { ProjectEventCorrectionProps } from "@/app/(admin)/admin/events/[id]/edit/projectEventCorrectionProps";
import type { AnswerSummarySection } from "@/lib/onboarding/answer-summary";
import type { ActionResult } from "@/lib/actions/events";

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/**
 * The client's answers, shown once: read-only, or as the correction form after
 * "Corregir" (also opened by `#correccion`). Saving uses the same form and
 * action as /admin/events/[id]/edit and then reloads the order's data.
 */
export function ClientInformation({ information, correction = null, correctionError = null }: {
  information: ActionResult<AnswerSummarySection[] | null>;
  correction?: ProjectEventCorrectionProps | null;
  correctionError?: string | null;
}) {
  const router = useRouter();
  const linkedToCorrection = useSyncExternalStore(subscribeToHash, () => window.location.hash === "#correccion", () => false);
  const [editingChoice, setEditingChoice] = useState<boolean | null>(null);
  const [saved, setSaved] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const region = useRef<HTMLDivElement>(null);
  const editing = !!correction && (editingChoice ?? linkedToCorrection);

  // The control that had focus disappears when the form opens or closes.
  useEffect(() => {
    if (editingChoice !== null) region.current?.focus();
  }, [editingChoice]);

  function open() {
    setSaved(false);
    setEditingChoice(true);
  }

  function handleSaved() {
    // One transition: the form closes together with the refreshed answers, so
    // the previous ones are never shown after a correction.
    startRefresh(() => {
      router.refresh();
      setSaved(true);
      setEditingChoice(false);
    });
  }

  return (
    <section className="min-w-0 rounded-xl bg-card p-5 ring-1 ring-foreground/10">
      <div id="correccion" ref={region} tabIndex={-1} className="flex min-w-0 scroll-mt-40 flex-col gap-4 outline-none">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">Información del cliente</h2>
          {correction && !editing && <Button type="button" variant="outline" onClick={open}>Corregir</Button>}
        </div>
        {saved && !editing && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">Corrección guardada ✓</p>}
        {correctionError && <p role="alert" className="text-sm text-red-600">{correctionError}. Recarga antes de corregir.</p>}
        {editing ? (
          <ProjectEventCorrection {...correction} embedded busy={refreshing} onSaved={handleSaved} onCancel={() => setEditingChoice(false)} />
        ) : !information.success ? <div role="alert"><p>{information.error}</p><Button variant="outline" onClick={() => router.refresh()}>Reintentar consulta</Button></div> : information.data === null ? <p>Sin evento registrado.</p> : (
          information.data.map((section) => <section key={section.id} className="flex flex-col gap-2">
            <h3 className="font-medium">{section.label}</h3>
            <dl className="grid min-w-0 gap-3 sm:grid-cols-2">{section.rows.map((row) => <div key={row.id} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{row.label}</dt>
              <dd className="whitespace-pre-wrap break-words text-sm">{row.value}</dd>
            </div>)}</dl>
          </section>)
        )}
      </div>
    </section>
  );
}
