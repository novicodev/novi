"use client";

import { useState } from "react";
import type { InvitationConfig } from "@/lib/validation/invitation";
import { NoviRsvp } from "./NoviRsvp";

type Props = {
  rsvp: InvitationConfig["rsvp"];
  preview?: boolean;
  slug?: string;
};

export function RSVP({ rsvp, preview, slug }: Props) {
  const [name, setName] = useState("");
  const [attending, setAttending] = useState<"yes" | "no" | "">("");
  const [sent, setSent] = useState(false);

  if (!rsvp.enabled) return null;
  if (rsvp.channel === "novi" && slug) return <NoviRsvp slug={slug} />;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !attending) return;

    if (preview) {
      setSent(true);
      return;
    }

    if (rsvp.whatsappNumber) {
      const text = encodeURIComponent(
        `Hola! Soy ${name.trim()} y ${attending === "yes" ? "sí asistiré" : "no podré asistir"} al evento.`
      );
      const phone = rsvp.whatsappNumber.replace(/\D/g, "");
      window.open(`https://wa.me/${phone}?text=${text}`, "_blank");
    }
    setSent(true);
  }

  if (sent) {
    return (
      <section className="mx-auto max-w-xl px-6 py-12 text-center">
        <h2 className="text-2xl font-semibold">¡Gracias por confirmar!</h2>
        <p className="mt-2 text-muted-foreground">
          Tu respuesta ha sido registrada.
        </p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="mt-4 text-sm underline"
        >
          Enviar otra respuesta
        </button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-xl px-6 py-12">
      <h2 className="text-center text-2xl font-semibold tracking-tight">
        Confirma tu asistencia
      </h2>
      {rsvp.text ? (
        <p className="mt-2 text-center text-sm text-muted-foreground">
          {rsvp.text}
        </p>
      ) : null}
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="rsvp-name" className="text-sm font-medium">
            Nombre
          </label>
          <input
            id="rsvp-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tu nombre"
            required
            className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/50"
          />
        </div>
        <fieldset>
          <legend className="text-sm font-medium">¿Asistirás?</legend>
          <div className="mt-2 flex gap-3">
            <label className="flex items-center gap-2 rounded-md border px-4 py-2 text-sm has-[input:checked]:bg-primary has-[input:checked]:text-primary-foreground">
              <input
                type="radio"
                name="attending"
                value="yes"
                checked={attending === "yes"}
                onChange={() => setAttending("yes")}
                required
              />
              Sí, asistiré
            </label>
            <label className="flex items-center gap-2 rounded-md border px-4 py-2 text-sm has-[input:checked]:bg-primary has-[input:checked]:text-primary-foreground">
              <input
                type="radio"
                name="attending"
                value="no"
                checked={attending === "no"}
                onChange={() => setAttending("no")}
                required
              />
              No podré
            </label>
          </div>
        </fieldset>
        <button
          type="submit"
          className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          {rsvp.whatsappNumber && !preview ? "Confirmar por WhatsApp" : "Confirmar"}
        </button>
        {preview ? (
          <p className="text-center text-xs text-muted-foreground">
            Vista previa — no se enviará mensaje real
          </p>
        ) : null}
      </form>
    </section>
  );
}
