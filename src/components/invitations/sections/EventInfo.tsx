import type { InvitationConfig } from "@/lib/validation/invitation";

type Props = {
  event: InvitationConfig["event"];
};

export function EventInfo({ event }: Props) {
  if (!event.date && !event.time && !event.location && !event.description) {
    return null;
  }

  return (
    <section className="mx-auto max-w-2xl px-6 py-12 text-center">
      <h2 className="text-2xl font-semibold tracking-tight">Detalles del evento</h2>
      <div className="mt-6 space-y-3 text-muted-foreground">
        {event.date ? (
          <p>
            <span className="font-medium text-foreground">Fecha: </span>
            {event.date}
            {event.time ? ` a las ${event.time}` : null}
          </p>
        ) : null}
        {event.location ? (
          <p>
            <span className="font-medium text-foreground">Lugar: </span>
            {event.location}
          </p>
        ) : null}
        {event.description ? (
          <p className="mx-auto max-w-prose whitespace-pre-wrap pt-2 text-sm">
            {event.description}
          </p>
        ) : null}
      </div>
    </section>
  );
}
