type VenueProps = {
  name: string;
  address: string;
  directionsUrl?: string | null;
  mapUrl?: string | null;
  directionsLabel?: string;
  mapTitle?: string;
  className?: string;
};

/** Venue landmark with readable address and optional navigational affordances. */
export function Venue({ name, address, directionsUrl, mapUrl, directionsLabel = "Cómo llegar", mapTitle = "Mapa de ubicación", className }: VenueProps) {
  const headingId = useId();
  return (
    <section className={className} aria-labelledby={headingId}>
      <h2 id={headingId}>{name}</h2>
      <address>{address}</address>
      {directionsUrl ? <a href={directionsUrl} target="_blank" rel="noopener noreferrer">{directionsLabel}</a> : null}
      {mapUrl ? <iframe title={mapTitle} src={mapUrl} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /> : null}
    </section>
  );
}
import { useId } from "react";
