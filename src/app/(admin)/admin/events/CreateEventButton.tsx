"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createEvent } from "@/lib/actions/events";
import { templateRegistry } from "@/templates/registry";
import { DEFAULT_TEMPLATE_ID } from "@/lib/validation/event";

// Options/labels derive from the registry — adding a template needs no UI edit
const TEMPLATE_OPTIONS: { value: string; label: string }[] = Object.values(
  templateRegistry
).map((entry) => ({ value: entry.id, label: entry.name }));

// Validate against registry to avoid drift between UI and server
const validTemplates = new Set(Object.keys(templateRegistry));

export function CreateEventButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [template, setTemplate] = useState<string>(DEFAULT_TEMPLATE_ID);
  const [showForm, setShowForm] = useState(false);

  function handleCreate() {
    if (!name.trim()) {
      setError("El nombre es requerido");
      return;
    }
    if (!validTemplates.has(template)) {
      setError("Template no válido");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await createEvent({ name: name.trim(), template });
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
    <div className="flex items-center gap-2 flex-wrap">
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
      <select
        value={template}
        onChange={(e) => setTemplate(e.target.value)}
        disabled={isPending}
        className="rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
        aria-label="Template"
      >
        {TEMPLATE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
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
