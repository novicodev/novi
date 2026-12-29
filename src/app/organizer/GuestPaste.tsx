"use client";

import { useMemo, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { PASTE_LIMIT, parseGuestList, type PastedGuest } from "@/lib/organizer/guest-list";
import type { OrganizerGuest } from "@/lib/organizer/guests";
import { browserToken } from "./browserToken";

export type NewGuest = Extract<PastedGuest, { ok: true }>["guest"] & { token: string };
type Props = {
  guests: OrganizerGuest[];
  onClose: () => void;
  /** Resolves with what went wrong, or null once they are in the list. */
  onSave: (rows: NewGuest[]) => Promise<string | null>;
};

/** Adds a whole list at once, showing how each line was read before saving it. */
export function GuestPaste({ guests, onClose, onSave }: Props) {
  const [text, setText] = useState(""), [saving, setSaving] = useState(false), [notice, setNotice] = useState<string | null>(null);
  // The list as it was when this opened: the ones just added must not read as repeated while it closes.
  const [current] = useState(guests);
  // One token for each name, so that trying again after a lost answer finds what was saved.
  const tokens = useRef(new Map<string, string>());
  const rows = useMemo(() => parseGuestList(text, current), [text, current]);
  const ready = rows.flatMap((row) => (row.ok ? [row.guest] : [])), review = rows.filter((row) => !row.ok), people = ready.reduce((sum, { cupos }) => sum + cupos, 0);
  const tooMany = ready.length > PASTE_LIMIT;

  async function save() {
    if (saving || !ready.length || tooMany) return;
    setSaving(true);
    setNotice(null);
    const error = await onSave(
      ready.map((guest) => {
        const token = tokens.current.get(guest.name) ?? browserToken();
        tokens.current.set(guest.name, token);
        return { ...guest, token };
      }),
    );
    setSaving(false);
    if (error) setNotice(error);
    else onClose();
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>Añadir varios invitados</DialogTitle>
          <DialogDescription>
            Pega tu lista de una nota, un chat o una hoja de cálculo. Va uno por línea.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="guest-paste">Tu lista</FieldLabel>
          <Textarea
            id="guest-paste"
            className="max-h-64 min-h-40 text-base"
            value={text}
            disabled={saving}
            onChange={(event) => {
              setText(event.target.value);
              setNotice(null);
            }}
            placeholder={"Laura y Andrés, 2, 300 123 4567\nFamilia Pérez, 4\nTía Mónica"}
            aria-describedby="guest-paste-help"
          />
          <FieldDescription id="guest-paste-help">
            Después del nombre puedes poner los cupos y el teléfono, separados por comas. Sin cupos,
            queda uno.
          </FieldDescription>
        </Field>
        {rows.length > 0 && (
          <div className="flex flex-col gap-3">
            <p role="status" className="font-medium">
              {ready.length === 1 ? "1 invitado listo" : `${ready.length} invitados listos`}, {people}{" "}
              {people === 1 ? "cupo" : "cupos"}
              {review.length > 0 && `. ${review.length} por revisar`}
            </p>
            {review.length > 0 && (
              <ul aria-label="Líneas por revisar" className="flex flex-col gap-2 rounded-lg border border-warning/40 bg-warning/5 p-3 text-sm">
                {review.map((row) => (
                  <li key={row.line}>
                    <span className="font-medium [overflow-wrap:anywhere]">{row.text}</span>
                    <span className="block text-muted-foreground">{!row.ok && row.reason}</span>
                  </li>
                ))}
              </ul>
            )}
            {ready.length > 0 && (
              <ul aria-label="Invitados listos" className="max-h-56 divide-y overflow-y-auto rounded-lg border">
                {ready.map((guest) => (
                  <li key={guest.name} className="flex items-baseline justify-between gap-3 px-3 py-2 text-sm">
                    <span className="min-w-0 [overflow-wrap:anywhere]">{guest.name}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {guest.cupos} {guest.cupos === 1 ? "cupo" : "cupos"}
                      {guest.phone && ` · ${guest.phone}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {(notice || tooMany) && (
          <Alert variant="destructive">
            <AlertDescription>{notice ?? `Añade hasta ${PASTE_LIMIT} invitados a la vez.`}</AlertDescription>
          </Alert>
        )}
        <DialogFooter className="flex-wrap gap-2">
          <Button type="button" variant="outline" className="min-h-11" disabled={saving} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="button" className="min-h-11" disabled={saving || !ready.length || tooMany} onClick={() => void save()}>
            {saving ? "Guardando…" : ready.length > 1 ? `Añadir ${ready.length} invitados` : "Añadir a la lista"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
