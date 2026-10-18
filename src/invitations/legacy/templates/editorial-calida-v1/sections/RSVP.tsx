import { Suspense } from "react";
import type { InvitationConfig } from "@/lib/validation/invitation";
import { WhatsAppRSVP } from "@/invitations/legacy/templates/editorial-calida-v1/components/WhatsAppRSVP";
import { NoviRsvp } from "@/invitations/legacy/templates/basic-event-v1/sections/NoviRsvp";

type Props = {
  rsvp: InvitationConfig["rsvp"];
  /** Server-resolved guest identity (`?invitacion=` carve-out) — forwarded to WhatsAppRSVP. */
  identityName?: string | null;
  slug?: string;
};

export function RSVP({ rsvp, identityName, slug }: Props) {
  if (rsvp.enabled === false) return null;
  if (rsvp.channel === "novi" && slug) return <NoviRsvp slug={slug} />;

  const text = rsvp.text?.trim() || null;
  const number = rsvp.whatsappNumber?.trim() || null;
  // Default wa.me message when none provided
  const message =
    rsvp.text?.trim() || "¡Hola! Confirmo mi asistencia. ";

  return (
    <section
      data-reveal
      aria-label="Confirmar asistencia"
      className="bg-[var(--bg-surface)] px-6 py-12 text-center sm:px-8 sm:py-16"
    >
      <div className="mx-auto max-w-2xl">
        <p className="font-sans text-[11px] uppercase tracking-[0.24em] text-[var(--text-muted)]">
          R.S.V.P.
        </p>
        <h2 className="mt-3 font-serif text-3xl font-light tracking-tight text-[var(--text-main)] sm:text-4xl">
          Confirma tu asistencia
        </h2>
        {text ? (
          <p className="mx-auto mt-4 max-w-prose font-sans text-sm leading-7 text-[var(--text-muted)] sm:text-[15px]">
            {text}
          </p>
        ) : (
          <p className="mx-auto mt-4 max-w-prose font-sans text-sm leading-7 text-[var(--text-muted)]">
            Nos encantaría contar contigo en este día especial.
          </p>
        )}

        <div className="mt-8 flex flex-col items-center justify-center gap-3">
          <Suspense
            fallback={
              <span className="inline-flex items-center justify-center rounded-full border border-[var(--accent-gold)] bg-transparent px-8 py-3 font-sans text-xs uppercase tracking-[0.2em] text-[var(--text-main)] opacity-60">
                Cargando…
              </span>
            }
          >
            <WhatsAppRSVP
              number={number}
              message={message}
              identityName={identityName}
              fallbackText="Escríbenos para confirmar tu asistencia."
              className="inline-flex items-center justify-center rounded-full border border-[var(--accent-gold)] bg-transparent px-8 py-3 font-sans text-xs uppercase tracking-[0.2em] text-[var(--text-main)] transition-colors hover:bg-[var(--accent-gold)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-surface)]"
              dataWhatsAppNumber={number ?? undefined}
            >
              Confirmar por WhatsApp
            </WhatsAppRSVP>
          </Suspense>
          <p className="font-sans text-xs tracking-wide text-[var(--text-muted)] opacity-70">
            Te llevará a WhatsApp con un mensaje listo
          </p>
        </div>

        {/* Decorative gold rule */}
        <div
          aria-hidden="true"
          className="mx-auto mt-10 h-px w-12 bg-[var(--accent-gold)] opacity-40"
        />
      </div>
    </section>
  );
}
