import { guestAddressee } from "@/lib/guest-rsvp/addressee";

type Greeted = { capabilities: { noviRsvp?: unknown }; guest?: { name: string; treatment?: string | null } | null };

/**
 * Whether an invitation with the guest list of Novi names who opens it. One
 * published before this existed says nothing, and stays exactly as it was until
 * it is generated and published again.
 */
export const namesGuest = ({ noviRsvp }: Greeted["capabilities"]): boolean =>
  !noviRsvp || Boolean((noviRsvp as { payload?: { greeting?: unknown } }).payload?.greeting);

/** "Querida familia Pérez", for the cover. Empty for the general link, which looks as it always did. */
export const guestGreeting = ({ capabilities, guest }: Greeted): string =>
  guest && namesGuest(capabilities) ? guestAddressee({ name: guest.name, treatment: guest.treatment ?? null }) : "";
