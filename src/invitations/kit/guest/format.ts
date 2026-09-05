import type { InvitationGuest } from "@/invitations/runtime/types";

const TREATMENT_LABELS: Record<string, string> = {
  a: "Querida",
  d: "Querido",
  fam: "Querida familia",
  grupo: "Queridos",
};

/** Converts Novi's stored treatment key into invitation-facing copy. */
export function formatGuestAddressee(guest: InvitationGuest): string {
  const treatment = guest.treatment
    ? (TREATMENT_LABELS[guest.treatment] ?? guest.treatment)
    : null;
  return treatment ? `${treatment} ${guest.name}` : guest.name;
}
