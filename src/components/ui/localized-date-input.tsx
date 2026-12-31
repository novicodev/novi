"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";

import { WheelColumn } from "@/components/ui/wheel-column";
import { WheelSheet } from "@/components/ui/wheel-sheet";
import { composeIsoDate, daysInMonth, formatLongDate, MONTH_NAMES, parseIsoDate, yearOptions } from "@/lib/forms/wheel";
import { cn } from "@/lib/utils";

function today() {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

/**
 * Date field with wheel (slide) columns for day, month and year. The value is
 * still `YYYY-MM-DD`. A visually hidden native input keeps the `id`, so labels,
 * autofill and browser tests (`fill("2027-03-20")`) keep working.
 */
export function LocalizedDateInput({
  id,
  value,
  onChange,
  onBlur,
  invalid,
  className,
  title = "Elige la fecha",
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
  const [draft, setDraft] = useState(today);
  const longDate = formatLongDate(value);
  const years = yearOptions(today().year, parseIsoDate(value)?.year);
  const draftIso = composeIsoDate(draft.year, draft.month, draft.day);

  function openSheet() {
    setDraft(parseIsoDate(value) ?? today());
    setOpen(true);
  }

  function close(next?: string) {
    if (next !== undefined) onChange(next);
    setOpen(false);
    onBlur();
  }

  function update(part: Partial<typeof draft>) {
    setDraft((current) => {
      const next = { ...current, ...part };
      return { ...next, day: Math.min(next.day, daysInMonth(next.year, next.month)) };
    });
  }

  return (
    <div className={cn("onboarding-localized-date relative", className)}>
      <input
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
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-input bg-transparent px-3 text-left text-sm outline-none transition-colors hover:border-foreground/45 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-[invalid=true]:border-destructive data-[invalid=true]:ring-3 data-[invalid=true]:ring-destructive/20"
        aria-label={value ? `Cambiar fecha: ${longDate}` : "Seleccionar fecha"}
        aria-haspopup="dialog"
        data-invalid={invalid || undefined}
        onClick={openSheet}
      >
        <span className={cn("truncate first-letter:uppercase", value ? "text-foreground" : "text-muted-foreground")}>
          {longDate || "Toca para elegir la fecha"}
        </span>
        <CalendarDays className="size-4 shrink-0 text-foreground" aria-hidden="true" />
      </button>
      <WheelSheet
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
        title={title}
        preview={formatLongDate(draftIso)}
        onConfirm={() => close(draftIso)}
        onClear={clearable && value ? () => close("") : undefined}
        clearLabel="Quitar fecha"
      >
        <WheelColumn
          label="Día"
          className="max-w-20"
          value={draft.day}
          onChange={(day) => update({ day })}
          items={Array.from({ length: daysInMonth(draft.year, draft.month) }, (_, index) => ({ value: index + 1, label: String(index + 1) }))}
        />
        <WheelColumn
          label="Mes"
          className="flex-[2]"
          value={draft.month}
          onChange={(month) => update({ month })}
          items={MONTH_NAMES.map((name, index) => ({ value: index + 1, label: name[0].toUpperCase() + name.slice(1) }))}
        />
        <WheelColumn
          label="Año"
          className="max-w-24"
          value={draft.year}
          onChange={(year) => update({ year })}
          items={years.map((year) => ({ value: year, label: String(year) }))}
        />
      </WheelSheet>
    </div>
  );
}
