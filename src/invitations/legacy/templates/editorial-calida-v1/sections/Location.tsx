import type { InvitationConfig } from "@/lib/validation/invitation";
import { MapEmbed } from "@/invitations/legacy/templates/editorial-calida-v1/components/MapEmbed";

type Props = {
  location: InvitationConfig["location"];
};

export function Location({ location }: Props) {
  const name = location.name?.trim() || null;
  const address = location.address?.trim() || null;
  const description = location.description?.trim() || null;
  const mapsUrl = location.mapsUrl?.trim() || null;

  if (!name && !address && !description && !mapsUrl) return null;

  return (
    <section
      data-reveal
      aria-label="Ubicación"
      className="bg-[var(--bg-primary)] px-6 py-12 sm:px-8 sm:py-16"
    >
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="text-center">
          <p className="font-sans text-[11px] uppercase tracking-[0.24em] text-[var(--text-muted)]">
            Ubicación
          </p>
          {name ? (
            <h2 className="mt-3 font-serif text-3xl font-light tracking-tight text-[var(--text-main)] sm:text-4xl">
              {name}
            </h2>
          ) : (
            <h2 className="mt-3 font-serif text-3xl font-light tracking-tight text-[var(--text-main)] sm:text-4xl">
              Cómo llegar
            </h2>
          )}
          {address ? (
            <p className="mx-auto mt-3 max-w-xl font-sans text-sm leading-relaxed text-[var(--text-muted)] sm:text-[15px]">
              {address}
            </p>
          ) : null}
          {description ? (
            <p className="mx-auto mt-4 max-w-prose whitespace-pre-wrap font-sans text-sm leading-7 text-[var(--text-muted)]">
              {description}
            </p>
          ) : null}
        </div>

        {/* Map — aspect 0.82 mobile -> 1.32 desktop, filtered lazy */}
        {mapsUrl ? (
          <div className="mx-auto mt-8 max-w-3xl">
            <div className="relative aspect-[0.82] overflow-hidden rounded-xl border border-[var(--accent-gold)]/20 bg-[var(--bg-surface)] shadow-sm sm:aspect-[1.32]">
              <MapEmbed
                mapsUrl={mapsUrl}
                filtered
                title={name ? `Mapa — ${name}` : "Mapa de ubicación"}
                className="absolute inset-0 h-full w-full border-0"
              />
            </div>
            <div className="mt-4 text-center">
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-full border border-[var(--accent-gold)] bg-transparent px-6 py-2.5 font-sans text-xs uppercase tracking-[0.18em] text-[var(--text-main)] transition-colors hover:bg-[var(--accent-gold)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
              >
                Abrir en mapas
              </a>
            </div>
          </div>
        ) : null}

        {/* Gold divider */}
        <div
          aria-hidden="true"
          className="mx-auto mt-10 flex items-center justify-center gap-3"
        >
          <span className="h-px w-8 bg-[var(--accent-gold)] opacity-40" />
          <span className="h-1 w-1 rotate-45 bg-[var(--accent-gold)] opacity-50" />
          <span className="h-px w-8 bg-[var(--accent-gold)] opacity-40" />
        </div>
      </div>
    </section>
  );
}
