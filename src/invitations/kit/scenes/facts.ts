import type { ContentConfig } from "@/invitations/runtime/invitationConfigV1";
import type { OrganizedTransport } from "@/lib/onboarding/transport";
import { guestGreeting, namesGuest } from "../guest/greeting";

/**
 * What an XV invitation can say. The prototype and the template read the same
 * compiled document, so a design never needs its data rewritten to reach Novi.
 */
export type XvData = {
  publicFacts: { event: { slug: string; name: string; startsAt: string } };
  content: ContentConfig & { transport?: OrganizedTransport };
  capabilities: {
    countdown?: unknown;
    whatsappRsvp?: { payload: { phone: string; message: string; deadline?: string | null } };
    noviRsvp?: unknown;
    noviSignature?: unknown;
    music?: { payload: { title: string; artist?: string } };
  };
  assets: Array<{ role: string; src: string; alt: string }>;
  guest: { name: string; treatment?: string | null } | null;
  design: { heroFocalPoint: "center" | "top" | "bottom" };
};
type Details = XvData["content"]["details"];
export type Color = { name: string; hex: string };
export type Photo = { src: string; alt: string };
export type Song = { src: string; title: string; artist: string };

const TIME_ZONE = "America/Bogota";
const at = (date: string, time: string) => `${date}T${time}:00-05:00`;
const format = (value: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: TIME_ZONE, ...options }).format(new Date(value)).replace(/\s/g, " ");
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** "7:00 p. m.", which never breaks between two lines. */
export const hourOf = (date: string, time: string) => format(at(date, time), { hour: "numeric", minute: "2-digit" }).replaceAll(" ", "\u00a0");
export const dayMonth = (date: string) => format(at(date, "12:00"), { day: "numeric", month: "long" });

const RESERVED: Record<NonNullable<Details["reservedColors"]>["tokens"][number], Color> = {
  white: { name: "blanco", hex: "#fbfcfd" }, gold: { name: "dorado", hex: "#dfa23a" }, pink: { name: "rosa", hex: "#f4759b" },
  black: { name: "negro", hex: "#262833" }, red: { name: "rojo", hex: "#d3203b" }, blue: { name: "azul", hex: "#2b78b8" },
};
/** Colors a client writes by hand. Any other wording is shown as written. */
const WRITTEN: Record<string, string> = {
  lila: "#b79ae0", morado: "#6d3f9c", violeta: "#7b4fc0", lavanda: "#c3b1ea", verde: "#4d9465", esmeralda: "#10795a", menta: "#a5dcc3", oliva: "#7f8a45",
  plateado: "#c3cad3", plata: "#c3cad3", gris: "#8d97a3", beige: "#e3d0ae", crema: "#f3e6c8", champaña: "#e7cfa3", marfil: "#f5efdd", fucsia: "#d4267e",
  magenta: "#c2207a", coral: "#f47c62", durazno: "#f8b48f", salmón: "#f39a86", naranja: "#ec7a2c", amarillo: "#f4cb3a", vino: "#7d1230", vinotinto: "#6f1029",
  turquesa: "#2fb3b5", celeste: "#a4d3ee", café: "#7a4a2b", terracota: "#bb5a3c",
};

function reservedColors(details: Details["reservedColors"]) {
  if (!details) return null;
  const known = details.tokens.map((token) => RESERVED[token]);
  const words = (details.other ?? "").trim().toLowerCase().split(/\s*(?:,| y )\s*/).filter(Boolean);
  const readable = words.every((word) => Object.hasOwn(WRITTEN, word));
  const extra = readable ? words.filter((word) => !known.some(({ name }) => name === word)).map((word) => ({ name: word, hex: WRITTEN[word] })) : [];
  return { known: [...known, ...extra], written: readable ? "" : capitalize(details.other!.trim()) };
}

/** The photos and the song exist only when the order has them: the form does not promise them. */
export function readMedia({ assets, capabilities }: Pick<XvData, "assets" | "capabilities">): { gallery: Photo[]; music: Song | null } {
  const credit = capabilities.music?.payload, song = credit && assets.find(({ role }) => role === "audio");
  return {
    gallery: assets.filter(({ role }) => role === "gallery").map(({ src, alt }) => ({ src, alt })),
    music: song ? { src: song.src, title: credit.title, artist: credit.artist ?? "" } : null,
  };
}

/** Only confirmed answers. Whatever the client did not answer is null or empty, never a placeholder. */
export function readFacts({ content, publicFacts: { event }, capabilities, assets, guest, design }: XvData) {
  const start = event.startsAt, date = start.slice(0, 10);
  const place = (kind: "ceremony" | "reception") => {
    const moment = content.moments.find((candidate) => candidate.kind === kind);
    return moment ? { ...moment.venue, map: moment.venue.map?.href ?? "", date: moment.date, time: moment.time, hour: hourOf(moment.date, moment.time) } : null;
  };
  const reception = place("reception")!, ceremony = place("ceremony"), bus = content.transport;
  const transport = bus ? {
    name: bus.meetingPoint.name, address: bus.meetingPoint.address ?? "", map: bus.meetingPoint.mapsUrl, instructions: bus.instructions ?? "",
    date: bus.departureAt.slice(0, 10), time: bus.departureAt.slice(11, 16), hour: hourOf(bus.departureAt.slice(0, 10), bus.departureAt.slice(11, 16)),
  } : null;
  const { dressCode, gifts, note } = content.details, whatsapp = capabilities.noviRsvp ? undefined : capabilities.whatsappRsvp?.payload;
  const { opening, reflection, transition, closing } = content.narrative;
  return {
    name: content.hero.protagonist.trim(), eventName: event.name, slug: event.slug, hosts: content.hero.hosts?.trim() ?? "",
    message: [opening, reflection, transition, closing].flatMap((block) => block ? [block.heading, ...block.paragraphs] : []).filter(Boolean).join("\n"),
    start, date, day: Number(format(start, { day: "numeric" })), month: format(start, { month: "long" }), year: format(start, { year: "numeric" }),
    weekday: capitalize(format(start, { weekday: "long" })),
    reception, ceremony, transport,
    /** The form does not ask for a program: it comes from the confirmed hours of the same day. */
    moments: [{ label: "Recepción", at: reception }, { label: "Ceremonia", at: ceremony }, { label: "Sale el bus", at: transport }]
      .flatMap(({ label, at: moment }) => moment?.date === date ? [{ label, time: moment.time, hour: moment.hour }] : []).sort((a, b) => a.time.localeCompare(b.time)),
    dress: dressCode ? { code: dressCode.code, note: dressCode.notes?.trim() ?? "" } : null,
    colors: reservedColors(content.details.reservedColors),
    /** "No mencionar regalos" removes the section; it never becomes "Sin regalos". */
    gifts: gifts && gifts.mode !== "none" ? { mode: gifts.mode, details: gifts.details?.trim() ?? "" } : null,
    note: note?.trim() ?? "",
    ...readMedia({ assets, capabilities }),
    countdown: Boolean(capabilities.countdown),
    rsvp: capabilities.noviRsvp ? "novi" as const : whatsapp ? "whatsapp" as const : null,
    whatsapp: whatsapp ? { phone: whatsapp.phone, message: whatsapp.message } : null,
    deadline: whatsapp?.deadline ?? "",
    /** Who opened a personal link, and how the cover greets them: "Querida familia Pérez". Both empty for the general link. */
    guest: namesGuest(capabilities) ? guest?.name.trim() ?? "" : "",
    greeting: guestGreeting({ capabilities, guest }),
    /** The answer kept by Novi also plays the scene of the design. */
    noviScene: Boolean(capabilities.noviRsvp) && namesGuest(capabilities),
    footer: [content.footer?.message, content.footer?.hashtag].filter(Boolean).join("\n"),
    focus: design.heroFocalPoint,
  };
}
export type Facts = ReturnType<typeof readFacts>;

/** Every section a complete invitation has. A design may give them another order, not drop one. */
export const SCENES = ["cover", "message", "countdown", "date", "ceremony", "reception", "transport", "gallery", "dress", "colors", "gifts", "note", "rsvp"] as const;
export type SceneId = (typeof SCENES)[number];
/** What was not answered is not in the list, and the next section takes its place. */
export function sceneOrder(facts: Facts, order: readonly SceneId[] = SCENES): SceneId[] {
  const present: Record<SceneId, unknown> = {
    cover: true, message: facts.message || facts.hosts, countdown: facts.countdown, date: true, ceremony: facts.ceremony, reception: true,
    transport: facts.transport, gallery: facts.gallery.length, dress: facts.dress, colors: facts.colors, gifts: facts.gifts, note: facts.note, rsvp: true,
  };
  return order.filter((id) => present[id]);
}
/** The map button of each section that has one. */
export const mapLinks = (facts: Facts): Partial<Record<SceneId, string>> =>
  ({ ceremony: facts.ceremony?.map, reception: facts.reception.map, transport: facts.transport?.map });
