/**
 * To whom the host already opened WhatsApp, or copied the link for. Novi does
 * not know whether the message was sent, so this stays in the device it was
 * done from: it is a help to go down the list, not an answer of the guest.
 */
export type SharedLinks = Record<string, string>;

const key = (slug: string) => `novi:compartidas:${slug}`;

export function readShared(slug: string): SharedLinks {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key(slug)) ?? "{}");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, string] => typeof entry[1] === "string" && !Number.isNaN(Date.parse(entry[1]))));
  } catch {
    return {};
  }
}
export function saveShared(slug: string, shared: SharedLinks) {
  try {
    localStorage.setItem(key(slug), JSON.stringify(shared));
  } catch {
    // Private browsing: the list works the same, it only does not remember.
  }
}
export const sharedOn = (iso: string): string =>
  new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short" }).format(new Date(iso)).replace(".", "");
