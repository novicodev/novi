"use client";

import { useState } from "react";

/**
 * Copies the guest's personalized RSVP link (already built server-side with
 * buildRsvpLink — `<site>/<slug>?invitacion=<token>`). Uses the async
 * Clipboard API and falls back to execCommand for non-secure contexts.
 */
export function CopyLinkButton({ link, name }: { link: string; name: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = link;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copiar link de ${name}`}
      className="inline-flex rounded-md border px-2.5 py-1 text-xs font-medium dark:border-zinc-700"
    >
      {copied ? "Copiado" : "Copiar link"}
    </button>
  );
}