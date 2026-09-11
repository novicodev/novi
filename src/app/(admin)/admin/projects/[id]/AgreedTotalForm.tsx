"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setProjectAgreedTotal } from "@/lib/actions/project-agreed-total";

function formatCop(value: number): string {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(value);
}

export function AgreedTotalForm({ projectId, initialTotal }: { projectId: string; initialTotal: number | null }) {
  const router = useRouter();
  const [value, setValue] = useState(initialTotal === null ? "" : String(initialTotal));
  const [savedTotal, setSavedTotal] = useState(initialTotal);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    const trimmed = value.trim();
    const total = trimmed === "" ? null : Number(trimmed);
    startTransition(async () => {
      const result = await setProjectAgreedTotal({ projectId, total });
      if (!result.success) {
        setMessage(result.error);
        return;
      }
      setValue(result.data.total === null ? "" : String(result.data.total));
      setSavedTotal(result.data.total);
      setMessage(result.data.changed ? "Precio acordado actualizado." : "El precio ya tenía este valor.");
      router.refresh();
    });
  }

  return (
    <section className="rounded-xl border bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold">Precio final acordado</h2>
          <p className="mt-1 text-xs text-zinc-500">
            {savedTotal === null ? "Por definir" : formatCop(savedTotal)} · COP · independiente del precio de catálogo.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            inputMode="numeric"
            aria-label="Precio final acordado en pesos colombianos"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Por definir"
            className="w-36 rounded-lg border px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
          <button type="button" onClick={save} disabled={pending} className="rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">
            {pending ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </div>
      {message && <p role="status" className="mt-2 text-xs text-zinc-500">{message}</p>}
    </section>
  );
}
