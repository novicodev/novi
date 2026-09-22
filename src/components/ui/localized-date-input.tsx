"use client";

import { useRef } from "react";
import { CalendarDays } from "lucide-react";

import { cn } from "@/lib/utils";

function formatDate(value: string): string {
  const [year, month, day] = value.split("-");
  return year && month && day ? `${day}/${month}/${year}` : "dd/mm/aaaa";
}

export function LocalizedDateInput({
  id,
  value,
  onChange,
  onBlur,
  invalid,
  className,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  invalid?: boolean;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  function openPicker() {
    const input = inputRef.current;
    if (!input) return;

    try {
      input.showPicker();
    } catch {
      input.focus();
      input.click();
    }
  }

  return (
    <div className={cn("onboarding-localized-date relative", className)}>
      <input
        ref={inputRef}
        id={id}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        lang="es-CO"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between rounded-lg border border-input bg-transparent px-3 text-left text-sm outline-none transition-colors hover:border-foreground/45 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-[invalid=true]:border-destructive data-[invalid=true]:ring-3 data-[invalid=true]:ring-destructive/20"
        aria-label={value ? `Cambiar fecha: ${formatDate(value)}` : "Seleccionar fecha"}
        data-invalid={invalid || undefined}
        onClick={openPicker}
        onBlur={onBlur}
      >
        <span className={value ? "text-foreground" : "text-muted-foreground"}>{formatDate(value)}</span>
        <CalendarDays className="size-4 text-foreground" aria-hidden="true" />
      </button>
    </div>
  );
}
