"use client";

import { useState } from "react";

type CopyButtonProps = {
  value: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
};

/** Small clipboard action shared by admin surfaces. */
export function CopyButton({
  value,
  label = "Copiar",
  copiedLabel = "Copiado",
  className = "rounded-md border px-2.5 py-1 text-xs font-medium dark:border-zinc-700",
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copy() {
    setFailed(false);
    let ok = false;
    try {
      await navigator.clipboard.writeText(value);
      ok = true;
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      try {
        textarea.select();
        ok = document.execCommand("copy");
      } finally {
        textarea.remove();
      }
    }
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      setFailed(true);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={copy} className={className} aria-label={`${label}: ${value}`}>
        {copied ? copiedLabel : label}
      </button>
      {failed ? <span role="status" className="text-xs text-red-600 dark:text-red-400">No se pudo copiar</span> : null}
    </span>
  );
}
