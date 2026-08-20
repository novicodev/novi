"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createEvent } from "@/lib/actions/events";

export function CreateEventButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [showForm, setShowForm] = useState(false);

  function handleCreate() {
    if (!name.trim()) {
      setError("El nombre es requerido");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await createEvent({ name: name.trim() });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setName("");
      setShowForm(false);
      router.push(`/admin/events/${result.data.id}/edit`);
      router.refresh();
    });
  }

  if (!showForm) {
    return (
      <button
        onClick={() => setShowForm(true)}
        className="inline-flex items-center rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
      >
        + Crear evento
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nombre del evento"
        className="rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
        autoFocus
        onKeyDown={(e) => {
          if (e.key === "Enter") handleCreate();
          if (e.key === "Escape") setShowForm(false);
        }}
        disabled={isPending}
      />
      <button
        onClick={handleCreate}
        disabled={isPending}
        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
      >
        {isPending ? "Creando…" : "Crear"}
      </button>
      <button
        onClick={() => {
          setShowForm(false);
          setError(null);
          setName("");
        }}
        className="rounded-md border px-3 py-2 text-sm dark:border-zinc-700"
      >
        Cancelar
      </button>
      {error ? <span className="text-xs text-red-600">{error}</span> : null}
    </div>
  );
}
