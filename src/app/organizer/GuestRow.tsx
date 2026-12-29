"use client";

import { Bell, Check, Clock3, Copy, MessageCircle, Pencil, Send, Share2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  invitationMessage,
  isPlural,
  reminderMessage,
  STATUS_LABELS,
  whatsappUrl,
  type OrganizerGuest,
} from "@/lib/organizer/guests";
import { sharedOn } from "@/lib/organizer/shared-links";

const STATUS = {
  confirmed: { icon: Check, variant: "success" },
  pending: { icon: Clock3, variant: "warning" },
  declined: { icon: X, variant: "destructive" },
} as const;

type Props = {
  guest: OrganizerGuest;
  link: string | null;
  eventName: string | null | undefined;
  /** When the host shared this link from this device. */
  shared: string | undefined;
  busy: boolean;
  onShared: (id: string) => void;
  onUnshared: (id: string) => void;
  onCopy: (guest: OrganizerGuest, link: string) => void;
  onShare: (guest: OrganizerGuest, message: string) => void;
  onEdit: (guest: OrganizerGuest, trigger: HTMLElement) => void;
};

/** One guest and the next thing to do with them: send, remind, or write. */
export function GuestRow({ guest, link, eventName, shared, busy, onShared, onUnshared, onCopy, onShare, onEdit }: Props) {
  const { icon: StatusIcon, variant } = STATUS[guest.status], plural = isPlural(guest), pending = guest.status === "pending";
  const chat = whatsappUrl(guest.phone);
  const message = link && invitationMessage(guest.name, eventName, link, plural);
  const send = message && whatsappUrl(guest.phone, message);
  const remind = link && whatsappUrl(guest.phone, reminderMessage(guest.name, eventName, link, plural));
  const external = { target: "_blank", rel: "noopener noreferrer" } as const, wide = "min-h-11 min-w-0 flex-1 max-[359px]:px-1 max-[359px]:[&_svg]:hidden sm:flex-none";
  const next =
    !pending && chat ? (
      <Button variant="outline" className={wide} render={<a href={chat} {...external} />}>
        <MessageCircle data-icon="inline-start" />
        Abrir WhatsApp
      </Button>
    ) : shared && pending && remind ? (
      <Button variant="outline" className={wide} render={<a href={remind} onClick={() => onShared(guest.id)} {...external} />}>
        <Bell data-icon="inline-start" />
        Enviar recordatorio
      </Button>
    ) : send ? (
      <Button className={wide} render={<a href={send} onClick={() => onShared(guest.id)} {...external} />}>
        <Send data-icon="inline-start" />
        Enviar invitación
      </Button>
    ) : (
      <Button
        variant={pending && !shared ? "default" : "outline"}
        className={wide}
        disabled={!message}
        onClick={() => {
          if (message) onShare(guest, message);
        }}
      >
        <Share2 data-icon="inline-start" />
        Compartir invitación
      </Button>
    );
  return (
    <article
      aria-label={`Invitado: ${guest.name}`}
      className="flex flex-col gap-3 border-b p-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-5"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3 sm:justify-start">
          <h3 className="min-w-0 text-base leading-snug font-semibold [overflow-wrap:anywhere]">{guest.name}</h3>
          <Badge variant={variant} className="mt-0.5">
            <StatusIcon data-icon="inline-start" aria-hidden="true" />
            {STATUS_LABELS[guest.status]}
          </Badge>
        </div>
        <p className="mt-1 flex flex-wrap gap-x-2 text-sm text-muted-foreground">
          <span>
            {guest.cupos} {guest.cupos === 1 ? "cupo" : "cupos"}
          </span>
          <span aria-hidden="true">·</span>
          <span className="break-all">{guest.phone || "Sin teléfono"}</span>
        </p>
        {guest.phone && !chat && (
          <p className="mt-1 text-sm text-warning">Revisa el indicativo del teléfono para usar WhatsApp.</p>
        )}
        {shared && pending && (
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            Compartida el {sharedOn(shared)}
            <button
              type="button"
              className="min-h-11 underline underline-offset-4 hover:text-foreground sm:min-h-8"
              aria-label={`No la envié a ${guest.name}`}
              onClick={() => onUnshared(guest.id)}
            >
              No la envié
            </button>
          </p>
        )}
      </div>
      <div className="flex shrink-0 gap-2">
        {next}
        <Button
          variant="outline"
          className="size-11"
          aria-label="Copiar enlace"
          title="Copiar enlace"
          disabled={!link}
          onClick={() => {
            if (link) onCopy(guest, link);
          }}
        >
          <Copy />
        </Button>
        <Button
          variant="outline"
          className="size-11"
          aria-label="Editar"
          title="Editar"
          disabled={busy}
          onClick={(event) => onEdit(guest, event.currentTarget)}
        >
          <Pencil />
        </Button>
      </div>
    </article>
  );
}
