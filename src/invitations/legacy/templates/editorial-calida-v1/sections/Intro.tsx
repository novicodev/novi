import { Suspense } from "react";
import type { InvitationConfig } from "@/lib/validation/invitation";
import { GuestGreeting } from "@/invitations/legacy/templates/editorial-calida-v1/components/GuestGreeting";

type Props = {
  intro?: InvitationConfig["intro"];
  /** Server-resolved guest identity (`?invitacion=` carve-out) — forwarded to GuestGreeting. */
  identityName?: string | null;
};

export function Intro({ intro, identityName }: Props) {
  const story = intro?.story?.trim() || null;
  const guestLabel = intro?.guestLabel?.trim() || null;

  // No story and no greeting needed — still render greeting island alone for ?guest
  if (!story && !guestLabel) {
    return (
      <section
        aria-label="Bienvenida"
        className="mx-auto max-w-3xl px-6 py-12 text-center sm:py-16"
      >
        <div className="mx-auto max-w-2xl">
          <Suspense fallback={null}>
            <GuestGreeting label={guestLabel ?? "Para"} className="font-serif text-xl italic text-[var(--text-main)] sm:text-2xl" identityName={identityName} />
          </Suspense>
        </div>
      </section>
    );
  }

  return (
    <section
      data-reveal
      aria-label="Bienvenida"
      className="mx-auto max-w-3xl px-6 py-12 text-center sm:py-16"
    >
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Guest greeting island — 80ch via shared util */}
        <Suspense fallback={null}>
          <GuestGreeting
            label={guestLabel ?? "Para"}
            className="font-serif text-xl italic leading-relaxed text-[var(--text-main)] sm:text-2xl"
            identityName={identityName}
          />
        </Suspense>

        {story ? (
          <p className="mx-auto max-w-[60ch] font-sans text-[15px] leading-7 text-[var(--text-muted)] sm:text-base sm:leading-8">
            {story}
          </p>
        ) : null}

        {/* Decorative divider */}
        <div
          aria-hidden="true"
          className="mx-auto mt-8 flex items-center justify-center gap-3"
        >
          <span className="h-px w-8 bg-[var(--accent-gold)] opacity-50" />
          <span className="h-1 w-1 rotate-45 bg-[var(--accent-gold)] opacity-60" />
          <span className="h-px w-8 bg-[var(--accent-gold)] opacity-50" />
        </div>
      </div>
    </section>
  );
}
