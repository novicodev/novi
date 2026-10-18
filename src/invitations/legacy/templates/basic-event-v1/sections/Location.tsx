import type { InvitationConfig } from "@/lib/validation/invitation";

type Props = {
  location: InvitationConfig["location"];
};

export function Location({ location }: Props) {
  if (!location.name && !location.address && !location.description && !location.mapsUrl) {
    return null;
  }

  return (
    <section className="mx-auto max-w-2xl px-6 py-12 text-center">
      <h2 className="text-2xl font-semibold tracking-tight">Ubicación</h2>
      <div className="mt-6 space-y-3">
        {location.name ? (
          <p className="text-lg font-medium">{location.name}</p>
        ) : null}
        {location.address ? (
          <p className="text-muted-foreground">{location.address}</p>
        ) : null}
        {location.description ? (
          <p className="mx-auto max-w-prose whitespace-pre-wrap text-sm text-muted-foreground">
            {location.description}
          </p>
        ) : null}
        {location.mapsUrl ? (
          <a
            href={location.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Ver en mapa
          </a>
        ) : null}
      </div>
    </section>
  );
}
