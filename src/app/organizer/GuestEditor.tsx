"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  emptyGuestDraft,
  guestDraft,
  parseGuestDraft,
  PHONE_COUNTRIES,
  STATUS_LABELS,
  TREATMENT_LABELS,
  type GuestDraft,
  type GuestFieldErrors,
  type OrganizerGuest,
} from "@/lib/organizer/guests";
import type { GuestInput } from "@/lib/guest-rsvp/schemas";
import type { GuestStatus } from "@/lib/guest-rsvp/types";

const TOKEN_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
function browserToken() {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(24)),
    (byte) => TOKEN_ALPHABET[byte % 64],
  ).join("");
}
export type GuestSaveInput = GuestInput & { status: GuestStatus };

type Props = {
  guest: OrganizerGuest | null;
  onClose: () => void;
  onSave: (data: GuestSaveInput, token: string) => Promise<string | null>;
  onDelete: (guest: OrganizerGuest) => void;
};

export function GuestEditor({ guest, onClose, onSave, onDelete }: Props) {
  const [draft, setDraft] = useState<GuestDraft>(() =>
    guest ? guestDraft(guest) : emptyGuestDraft(),
  );
  const [token] = useState(browserToken);
  const [errors, setErrors] = useState<GuestFieldErrors>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const change = <K extends keyof GuestDraft>(key: K, value: GuestDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const parsed = parseGuestDraft(draft, guest ?? undefined);
    setNotice(null);
    if (!parsed.success) {
      setErrors(parsed.errors);
      // Focus after validation attributes have committed.
      window.requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    submitting.current = true;
    setSaving(true);
    setErrors({});
    try {
      const error = await onSave(parsed.data, token);
      if (error) setNotice(error);
      else onClose();
    } catch {
      setNotice("No pudimos guardar. Tus datos siguen aquí; inténtalo de nuevo.");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !submitting.current) onClose();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-xl"
        showCloseButton={!saving}
      >
        <DialogHeader>
          <DialogTitle>{guest ? "Editar invitado" : "Añadir invitado"}</DialogTitle>
          <DialogDescription>
            {guest
              ? "Actualiza sus datos, cupos y respuesta."
              : "Reserva sus cupos y añade un contacto para compartir la invitación."}
          </DialogDescription>
        </DialogHeader>
        <form ref={formRef} id="guest-editor-form" noValidate onSubmit={submit}>
          <fieldset disabled={saving} className="min-w-0">
            <FieldGroup>
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor="guest-name">Nombre del invitado</FieldLabel>
                <Input
                  className="min-h-11"
                  id="guest-name"
                  value={draft.name}
                  onChange={(event) => change("name", event.target.value)}
                  autoComplete="name"
                  maxLength={120}
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "guest-name-error" : undefined}
                  required
                />
                {errors.name && <FieldError id="guest-name-error">{errors.name}</FieldError>}
              </Field>
              <Field data-invalid={!!errors.phone}>
                <FieldLabel htmlFor="guest-phone">Teléfono / WhatsApp (opcional)</FieldLabel>
                <FieldGroup className="gap-2 sm:flex-row">
                  <Field className="sm:w-52 sm:shrink-0">
                    <FieldLabel htmlFor="guest-country" className="sr-only">
                      Indicativo del país
                    </FieldLabel>
                    <NativeSelect
                      id="guest-country"
                      value={draft.countryCode}
                      onChange={(event) => change("countryCode", event.target.value)}
                      className="w-full [&_select]:min-h-11"
                    >
                      {PHONE_COUNTRIES.map((country) => (
                        <NativeSelectOption key={country.code} value={country.code}>
                          {country.label}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field className="min-w-0">
                    <Input
                      className="min-h-11"
                      id="guest-phone"
                      type="tel"
                      maxLength={160}
                      inputMode="tel"
                      autoComplete="tel-national"
                      placeholder="300 123 4567"
                      value={draft.phone}
                      onChange={(event) => change("phone", event.target.value)}
                      aria-invalid={!!errors.phone}
                      aria-describedby={`guest-phone-help${errors.phone ? " guest-phone-error" : ""}`}
                    />
                  </Field>
                </FieldGroup>
                <FieldDescription id="guest-phone-help">
                  Elige el indicativo o pega el número completo con +. Un número antiguo se conserva
                  hasta que lo cambies.
                </FieldDescription>
                {errors.phone && <FieldError id="guest-phone-error">{errors.phone}</FieldError>}
              </Field>
              <Field data-invalid={!!errors.email}>
                <FieldLabel htmlFor="guest-email">Correo electrónico (opcional)</FieldLabel>
                <Input
                  className="min-h-11"
                  id="guest-email"
                  type="email"
                  autoComplete="email"
                  value={draft.email}
                  onChange={(event) => change("email", event.target.value)}
                  maxLength={160}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "guest-email-error" : undefined}
                />
                {errors.email && <FieldError id="guest-email-error">{errors.email}</FieldError>}
              </Field>
              <Field data-invalid={!!errors.cupos}>
                <FieldLabel htmlFor="guest-seats">Cupos asignados</FieldLabel>
                <Input
                  className="min-h-11"
                  id="guest-seats"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={999}
                  step={1}
                  value={draft.cupos}
                  onChange={(event) => change("cupos", event.target.value)}
                  aria-invalid={!!errors.cupos}
                  aria-describedby={`guest-seats-help${errors.cupos ? " guest-seats-error" : ""}`}
                  required
                />
                <FieldDescription id="guest-seats-help">
                  Incluye al invitado y sus acompañantes.
                </FieldDescription>
                {errors.cupos && <FieldError id="guest-seats-error">{errors.cupos}</FieldError>}
              </Field>
              <Field data-invalid={!!errors.treatment}>
                <FieldLabel id="guest-treatment-label">Tratamiento en la invitación</FieldLabel>
                <ToggleGroup
                  aria-labelledby="guest-treatment-label"
                  value={[draft.treatment || "auto"]}
                  onValueChange={(values) => {
                    if (values.length)
                      change(
                        "treatment",
                        values[0] === "auto" ? "" : (values[0] as GuestDraft["treatment"]),
                      );
                  }}
                  variant="outline"
                  className="w-full flex-wrap justify-start"
                >
                  <ToggleGroupItem className="min-h-11" value="auto">
                    Automático
                  </ToggleGroupItem>
                  {Object.entries(TREATMENT_LABELS).map(([value, label]) => (
                    <ToggleGroupItem className="min-h-11" key={value} value={value}>
                      {label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                {errors.treatment && <FieldError>{errors.treatment}</FieldError>}
              </Field>
              {guest && (
                <Field data-invalid={!!errors.status}>
                  <FieldLabel id="guest-status-label">Respuesta</FieldLabel>
                  <ToggleGroup
                    aria-labelledby="guest-status-label"
                    value={[draft.status]}
                    onValueChange={(values) => {
                      if (values.length) change("status", values[0] as GuestStatus);
                    }}
                    variant="outline"
                    className="w-full flex-wrap justify-start"
                  >
                    {Object.entries(STATUS_LABELS).map(([value, label]) => (
                      <ToggleGroupItem className="min-h-11" key={value} value={value}>
                        {label}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                  {errors.status && <FieldError>{errors.status}</FieldError>}
                </Field>
              )}
            </FieldGroup>
          </fieldset>
          {notice && (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          )}
        </form>
        <DialogFooter className="flex-wrap gap-2">
          {guest && (
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={() => onDelete(guest)}
              className="min-h-11 sm:mr-auto"
            >
              Eliminar invitado
            </Button>
          )}
          <Button className="min-h-11" type="button" variant="outline" disabled={saving} onClick={onClose}>
            Cancelar
          </Button>
          <Button className="min-h-11" type="submit" form="guest-editor-form" disabled={saving}>
            {saving ? "Guardando…" : guest ? "Guardar cambios" : "Añadir invitado"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
