import type { InvitationConfig } from "@/lib/validation/invitation";
import { ImageGallery } from "@/invitations/legacy/templates/editorial-calida-v1/components/ImageGallery";

type Props = {
  photoShare?: InvitationConfig["photoShare"];
  gallery?: InvitationConfig["gallery"];
  eventName?: string | null;
};

export function PhotoShare({ photoShare, gallery, eventName }: Props) {
  const url = photoShare?.url?.trim() || null;
  const isPending = !url;
  const images = gallery ?? [];

  const qrSrc = url
    ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(url)}&color=6B1D2F&bgcolor=F8E2E2`
    : null;

  const hasGallery = images.length > 0;

  // Empty state: no url + no gallery — still render pending card for editor preview context
  if (isPending && !hasGallery) {
    return (
      <section
        data-reveal
        aria-label="Compartir fotos"
        className="bg-[var(--bg-primary)] px-6 py-12 sm:px-8 sm:py-16"
      >
        <div className="mx-auto max-w-5xl text-center">
          <p className="font-sans text-[11px] uppercase tracking-[0.24em] text-[var(--text-muted)]">
            Comparte tus fotos
          </p>
          <h2 className="mt-3 font-serif text-3xl font-light tracking-tight text-[var(--text-main)] sm:text-4xl">
            Tus recuerdos
          </h2>
          <div
            data-pending="true"
            className="mx-auto mt-8 max-w-sm rounded-2xl border border-dashed border-[var(--accent-gold)]/30 bg-[var(--bg-surface)] px-6 py-10"
          >
            <p className="font-sans text-sm text-[var(--text-muted)]">
              Pronto podrás compartir tus fotos aquí
            </p>
            <p className="mt-2 font-sans text-xs text-[var(--text-muted)] opacity-70">
              El anfitrión añadirá el enlace después del evento
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      data-reveal
      aria-label="Compartir fotos"
      className="bg-[var(--bg-primary)] px-6 py-12 sm:px-8 sm:py-16"
    >
      <div className="mx-auto max-w-5xl">
        <div className="text-center">
          <p className="font-sans text-[11px] uppercase tracking-[0.24em] text-[var(--text-muted)]">
            Comparte tus fotos
          </p>
          <h2 className="mt-3 font-serif text-3xl font-light tracking-tight text-[var(--text-main)] sm:text-4xl">
            Tus recuerdos
          </h2>
          <p className="mx-auto mt-3 max-w-xl font-sans text-sm leading-relaxed text-[var(--text-muted)]">
            {eventName
              ? `Comparte las fotos de ${eventName} con todos`
              : "Comparte tus fotos del evento con todos los invitados"}
          </p>
        </div>

        {/* Gallery grid (max 12 via shared) */}
        {hasGallery ? (
          <div className="mx-auto mt-8 max-w-3xl">
            <ImageGallery
              images={images}
              max={12}
              className="grid grid-cols-2 gap-3 sm:grid-cols-3"
            />
          </div>
        ) : null}

        {/* QR block */}
        <div className="mx-auto mt-10 flex max-w-3xl flex-col items-center gap-6 sm:flex-row sm:justify-center">
          {qrSrc ? (
            <div className="qr-frame rotate-[2deg] rounded-2xl bg-[var(--accent-pink)] p-4 shadow-sm ring-1 ring-[var(--accent-burgundy)]/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrSrc}
                alt={url ? `QR para ${url}` : "QR"}
                width={180}
                height={180}
                loading="lazy"
                className="h-[180px] w-[180px] rounded-lg bg-white object-contain p-2"
              />
              <p className="mt-3 text-center font-sans text-[10px] uppercase tracking-[0.16em] text-[var(--accent-burgundy)]">
                Escanea para compartir
              </p>
            </div>
          ) : (
            <div
              data-pending="true"
              className="flex h-[212px] w-[212px] rotate-[2deg] items-center justify-center rounded-2xl border border-dashed border-[var(--accent-gold)]/30 bg-[var(--bg-surface)] p-6 text-center"
            >
              <p className="font-sans text-xs leading-relaxed text-[var(--text-muted)]">
                QR disponible pronto
              </p>
            </div>
          )}

          <div className="flex flex-col items-center gap-3 sm:items-start">
            {url ? (
              <>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="share-button inline-flex items-center justify-center rounded-full bg-[var(--brand)] px-6 py-3 font-sans text-sm font-medium text-white shadow-sm transition-colors hover:bg-[var(--brand)]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
                >
                  Subir fotos
                </a>
                <p className="max-w-[28ch] text-center font-sans text-xs leading-relaxed text-[var(--text-muted)] sm:text-left">
                  O escanea el QR. Las fotos se comparten con todos los invitados.
                </p>
                <p className="break-all text-center font-sans text-[11px] text-[var(--text-muted)] opacity-60 sm:text-left">
                  {url}
                </p>
              </>
            ) : (
              <p className="font-sans text-sm text-[var(--text-muted)]">
                Enlace de fotos pendiente del anfitrión
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
