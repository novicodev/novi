"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createGuests, type GuestParseErrorRow } from "@/lib/actions/guests";

/**
 * Bulk-mint island: `nombre; campo; tratamiento` per line (separators: `;`
 * preferred, `|` and tab also work, `, N` = cupos; tratamiento opcional
 * a|d|fam|grupo). Valid lines are inserted (token + status pending) and
 * per-line errors are reported; the list refreshes via router.refresh() so
 * counts update (design 5c).
 */
export function MintGuestsForm({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<GuestParseErrorRow[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  function handleSubmit() {
    setErrors([]);
    setNotice(null);
    startTransition(async () => {
      const result = await createGuests(eventId, text);
      if (!result.success) {
        // Keep the per-line parse diagnostics visible even when the insert fails.
        setErrors(result.errors ?? []);
        setNotice(result.error);
        return;
      }
      setErrors(result.data.errors);
      setText("");
      setNotice(
        result.data.created > 0
          ? `${result.data.created} invitado(s) creado(s)`
          : "Ninguna línea válida"
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-3 rounded-lg border bg-white p-4 dark:bg-zinc-950 dark:border-zinc-800">
      <label htmlFor="mint-guests" className="block text-sm font-medium">
        Invitados (uno por línea)
      </label>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Formato: nombre; teléfono, email o cupos; a|d|fam|grupo (tratamiento opcional)
      </p>
      <textarea
        id="mint-guests"
        rows={5}
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={isPending}
        placeholder={"Ana María; 2; a\nJuan; 3\nFlia López; 4; fam"}
        className="w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:focus:ring-white/10"
      />
      <button
        type="button"
        onClick={handleSubmit}
        disabled={isPending || !text.trim()}
        className="inline-flex rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
      >
        {isPending ? "Creando…" : "Crear invitados"}
      </button>
      {notice ? (
        <p role="status" aria-live="polite" className="text-sm text-zinc-600 dark:text-zinc-400">
          {notice}
        </p>
      ) : null}
      {errors.length > 0 ? (
        <ul className="text-xs text-red-600 dark:text-red-400">
          {errors.map((error) => (
            <li key={error.line}>
              Línea {error.line}: {error.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}