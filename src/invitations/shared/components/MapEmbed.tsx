type MapEmbedProps = {
  mapsUrl: string | null | undefined;
  filtered?: boolean;
  title?: string;
  className?: string;
};

/**
 * Shared map embed — behavior only (filtered lazy iframe).
 * Layout/aspect + border is owned by the template caller.
 * filtered=true applies editorial wash: saturate 0.96 / contrast 1.05 / grayscale 0.08
 */
export function MapEmbed({
  mapsUrl,
  filtered = false,
  title = "Mapa de ubicación",
  className,
}: MapEmbedProps) {
  if (!mapsUrl) return null;

  return (
    <iframe
      src={mapsUrl}
      title={title}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
      aria-label={title}
      className={className ?? "h-full w-full border-0"}
      style={
        filtered
          ? { filter: "saturate(0.96) contrast(1.05) grayscale(0.08)" }
          : undefined
      }
    />
  );
}
