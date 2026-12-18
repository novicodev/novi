"use client";

import { useState } from "react";

/**
 * Copies the guest's personalized RSVP link (already built server-side with
 * buildRsvpLink — `<site>/<slug>?invitacion=<token>`). Uses the async
 * Clipboard API and falls back to execCommand for non-secure contexts; the
 * temp textarea is always removed (try/finally) and a failed copy surfaces a
 * small error state instead of silently doing nothing.
 */
export function CopyLinkButton({ link, name }: { link: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleCopy() {
    setFailed(false);
    let ok = false;
    try {
      await navigator.clipboard.writeText(link);
      ok = true;
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = link;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      try {
        textarea.select();
        ok = document.execCommand("copy");
      } finally {
        document.body.removeChild(textarea);
      }
    }

    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      setFailed(true);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        aria-label={`Copiar link de ${name}`}
        className="inline-flex rounded-md border px-2.5 py-1 text-xs font-medium dark:border-zinc-700"
      >
        {copied ? "Copiado" : "Copiar link"}
      </button>
      {failed ? (
        <span role="status" aria-live="polite" className="text-xs text-red-600 dark:text-red-400">
          No se pudo copiar
        </span>
      ) : null}
    </div>
  );
}