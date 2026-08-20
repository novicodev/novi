import type { InvitationConfig } from "@/lib/validation/invitation";

type Props = {
  event: InvitationConfig["event"];
};

export function Footer({ event }: Props) {
  return (
    <footer className="border-t px-6 py-8 text-center text-sm text-muted-foreground">
      <p>
        {event.name ? event.name : "Invitación"} · Hecho con Novi
      </p>
      <p className="mt-1 text-xs opacity-70">
        Comparte este enlace para invitar a tus seres queridos
      </p>
    </footer>
  );
}
