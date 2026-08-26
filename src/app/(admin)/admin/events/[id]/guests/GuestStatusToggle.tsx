"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateGuestStatus } from "@/lib/actions/guests";
import { GUEST_STATUSES } from "@/lib/guest-rsvp/types";

/**
 * Manual status toggle (pending|confirmed|declined). Controlled select so a
 * failed update snaps back to the server status; router.refresh() re-renders
 * the RSC list with the new status + counts (design 5c).
 */
export function GuestStatusToggle({ guestId, status }: { guestId: string; status: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(next: string) {
    setError(null);
    startTransition(async () => {
      const result = await updateGuestStatus(guestId, next);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-2">
      <select
        aria-label="Estado del invitado"
        value={status}
        disabled={isPending}
        onChange={(e) => handleChange(e.target.value)}
        className="rounded-md border px-2 py-1 text-xs dark:bg-zinc-900 dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:focus:ring-white/10"
      >
        {GUEST_STATUSES.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
      {error ? (
        <span role="status" aria-live="polite" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </span>
      ) : null}
    </div>
  );
}