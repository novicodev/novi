"use client";

import { useState } from "react";
import { Clock } from "lucide-react";

import { WheelColumn } from "@/components/ui/wheel-column";
import { WheelSheet } from "@/components/ui/wheel-sheet";
import { composeTime, formatShortTime, minuteOptions, parseTime, type TimeParts } from "@/lib/forms/wheel";
import { cn } from "@/lib/utils";

const DEFAULT_TIME: TimeParts = { hour: 7, minute: 0, period: "pm" };

/**
 * Time field with wheel columns for hour, minutes (5-minute steps) and
 * a. m./p. m. The value is still 24h `HH:MM`; a visually hidden native input
 * keeps the `id` for labels and browser tests.
 */
export function LocalizedTimeInput({
  id,
  value,
  onChange,
  onBlur,
  invalid,
  className,
  title = "Elige la hora",
  clearable = true,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  invalid?: boolean;
  className?: string;
  title?: string;
  clearable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<TimeParts>(DEFAULT_TIME);
  const label = formatShortTime(value);
  const draftValue = composeTime(draft.hour, draft.minute, draft.period);

  function openSheet() {
    setDraft(parseTime(value) ?? DEFAULT_TIME);
    setOpen(true);
  }

  function close(next?: string) {
    if (next !== undefined) onChange(next);
    setOpen(false);
    onBlur();
  }

  return (
    <div className={cn("onboarding-localized-date relative", className)}>
      <input
        id={id}
        type="time"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-input bg-transparent px-3 text-left text-sm outline-none transition-colors hover:border-foreground/45 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-[invalid=true]:border-destructive data-[invalid=true]:ring-3 data-[invalid=true]:ring-destructive/20"
        aria-label={value ? `Cambiar hora: ${label}` : "Seleccionar hora"}
        aria-haspopup="dialog"
        data-invalid={invalid || undefined}
        onClick={openSheet}
      >
        <span className={value ? "text-foreground" : "text-muted-foreground"}>{label || "Toca para elegir la hora"}</span>
        <Clock className="size-4 shrink-0 text-foreground" aria-hidden="true" />
      </button>
      <WheelSheet
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
        title={title}
        preview={formatShortTime(draftValue)}
        onConfirm={() => close(draftValue)}
        onClear={clearable && value ? () => close("") : undefined}
        clearLabel="Quitar hora"
      >
        <WheelColumn
          label="Hora"
          value={draft.hour}
          onChange={(hour) => setDraft((current) => ({ ...current, hour }))}
          items={Array.from({ length: 12 }, (_, index) => ({ value: index + 1, label: String(index + 1) }))}
        />
        <WheelColumn
          label="Minutos"
          value={draft.minute}
          onChange={(minute) => setDraft((current) => ({ ...current, minute }))}
          items={minuteOptions(parseTime(value)?.minute).map((minute) => ({ value: minute, label: String(minute).padStart(2, "0") }))}
        />
        <WheelColumn
          label="a. m. o p. m."
          value={draft.period}
          onChange={(period) => setDraft((current) => ({ ...current, period }))}
          items={[{ value: "am", label: "a. m." }, { value: "pm", label: "p. m." }]}
        />
      </WheelSheet>
    </div>
  );
}
