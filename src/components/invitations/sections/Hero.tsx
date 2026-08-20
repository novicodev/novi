import type { InvitationConfig } from "@/lib/validation/invitation";

type Props = {
  hero: InvitationConfig["hero"];
  event: InvitationConfig["event"];
  theme: InvitationConfig["theme"];
};

export function Hero({ hero, event, theme }: Props) {
  const title = hero.title?.trim() || event.name || "Tu evento";
  const subtitle = hero.subtitle?.trim() || event.description || null;

  return (
    <section
      className="relative flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center"
      style={
        {
          backgroundColor: theme.primaryColor ?? "#111827",
          color: "#fff",
          fontFamily: theme.fontFamily ?? undefined,
        } as React.CSSProperties
      }
    >
      {hero.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={hero.image}
          alt={title}
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
      ) : null}
      <div className="relative z-10 max-w-2xl">
        {event.protagonists ? (
          <p className="mb-2 text-sm uppercase tracking-widest opacity-80">
            {event.protagonists}
          </p>
        ) : null}
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-4 text-lg opacity-90">{subtitle}</p>
        ) : null}
        {event.date ? (
          <p className="mt-6 text-sm opacity-75">
            {event.date}
            {event.time ? ` · ${event.time}` : null}
          </p>
        ) : null}
      </div>
    </section>
  );
}
