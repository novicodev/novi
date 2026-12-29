import { guestGreeting, namesGuest } from "@/invitations/kit/guest/greeting";
import { readMedia } from "@/invitations/kit/scenes/facts";
import { projectNarrative } from "@/invitations/runtime/narrative";
import type { HiloAzulInvitationData } from "./project";

/** What the design reads of the compiled document: the XV facts, with no fields of its own. */
export type HiloAzulData = Pick<HiloAzulInvitationData, "content" | "publicFacts" | "capabilities" | "assets" | "guest"> & { design: Pick<HiloAzulInvitationData["design"], "heroFocalPoint"> };
type Details = HiloAzulData["content"]["details"];
type Place = { name: string; address: string; map?: string; date: string; time: string };

const TIME_ZONE = "America/Bogota";
const at = (date: string, time: string) => `${date}T${time}:00-05:00`;
const format = (value: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-CO", { timeZone: TIME_ZONE, ...options }).format(new Date(value)).replace(/\s/g, " ");
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** Its parts never split between two lines. */
export const hourOf = (date: string, time: string) => format(at(date, time), { hour: "numeric", minute: "2-digit" }).replaceAll(" ", "\u00a0");
const dayMonth = (date: string) => format(at(date, "12:00"), { day: "numeric", month: "long" });

const DRESS: Record<NonNullable<Details["dressCode"]>["code"], { title: string; text: string }> = {
  formal: { title: "Vestuario formal", text: "Vestido largo y traje" },
  semi_formal: { title: "Vestuario semiformal", text: "Elegante y flexible" },
  smart_casual: { title: "Casual elegante", text: "Arreglado y cómodo" },
  unspecified: { title: "Ven como quieras", text: "No hay código de vestuario" },
};
const GIFTS: Partial<Record<NonNullable<Details["gifts"]>["mode"], { title: string; text: string }>> = {
  cash_envelopes: { title: "Lluvia\nde sobres", text: "Que vengas ya es el regalo." },
  other: { title: "Regalos", text: "Que vengas ya es el regalo." },
  transfer: { title: "Regalos", text: "Por transferencia." },
  external_registry: { title: "Mesa de regalos", text: "Que vengas ya es el regalo." },
  novi_registry: { title: "Mesa de regalos", text: "Que vengas ya es el regalo." },
};
const RESERVED: Record<NonNullable<Details["reservedColors"]>["tokens"][number], Spool> = {
  white: { name: "blanco", hex: "#fbfcfd" }, gold: { name: "dorado", hex: "#dfa23a" }, pink: { name: "rosa", hex: "#f4759b" },
  black: { name: "negro", hex: "#262833" }, red: { name: "rojo", hex: "#d3203b" }, blue: { name: "azul", hex: "#2b78b8" },
};
/** Colors a client may write by hand. Any other wording is shown as written, without a spool. */
const WRITTEN: Record<string, string> = {
  lila: "#b79ae0", morado: "#6d3f9c", violeta: "#7b4fc0", lavanda: "#c3b1ea", verde: "#4d9465", esmeralda: "#10795a", menta: "#a5dcc3", oliva: "#7f8a45",
  plateado: "#c3cad3", plata: "#c3cad3", gris: "#8d97a3", beige: "#e3d0ae", crema: "#f3e6c8", champaña: "#e7cfa3", marfil: "#f5efdd", fucsia: "#d4267e",
  magenta: "#c2207a", coral: "#f47c62", durazno: "#f8b48f", salmón: "#f39a86", naranja: "#ec7a2c", amarillo: "#f4cb3a", vino: "#7d1230", vinotinto: "#6f1029",
  turquesa: "#2fb3b5", celeste: "#a4d3ee", café: "#7a4a2b", terracota: "#bb5a3c",
};
export type Spool = { name: string; hex: string };

function reservedColors(details: Details["reservedColors"]) {
  if (!details) return null;
  const spools = details.tokens.map((token) => RESERVED[token]);
  let written = details.other?.trim() ?? "";
  const words = written.toLowerCase().split(/\s*(?:,| y )\s*/).filter(Boolean);
  if (words.length && spools.length + words.length <= 9 && words.every((word) => Object.hasOwn(WRITTEN, word))) {
    for (const word of words) if (!spools.some((spool) => spool.name === word)) spools.push({ name: word, hex: WRITTEN[word] });
    written = "";
  }
  return { spools, written: capitalize(written) };
}

export function readFacts(data: HiloAzulData) {
  const { content, publicFacts: { event }, capabilities } = data;
  const place = (kind: "ceremony" | "reception"): Place | null => {
    const moment = content.moments.find((candidate) => candidate.kind === kind);
    return moment ? { name: moment.venue.name, address: moment.venue.address, map: moment.venue.map?.href, date: moment.date, time: moment.time } : null;
  };
  const start = event.startsAt, day = Number(format(start, { day: "numeric" })), month = format(start, { month: "long" }), year = format(start, { year: "numeric" });
  const date = start.slice(0, 10), reception = place("reception")!, ceremony = place("ceremony");
  const bus = content.transport, { dressCode, gifts, note } = content.details;
  const whatsapp = capabilities.noviRsvp ? undefined : capabilities.whatsappRsvp?.payload;
  const transport = bus ? {
    name: bus.meetingPoint.name, address: bus.meetingPoint.address, map: bus.meetingPoint.mapsUrl, instructions: bus.instructions,
    date: bus.departureAt.slice(0, 10), time: bus.departureAt.slice(11, 16),
  } : null;
  const gift = gifts && GIFTS[gifts.mode];
  return {
    name: content.hero.protagonist.trim(), eventName: event.name, slug: event.slug, start, day, month, year,
    weekday: capitalize(format(start, { weekday: "long" })), weekIndex: (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7,
    hosts: content.hero.hosts?.trim() ?? "",
    message: Object.values(projectNarrative(content.narrative)).flatMap((block) => [block.heading, ...block.paragraphs]).filter(Boolean).join("\n"),
    reception, ceremony, transport,
    /** The program is not asked in the form: it comes from the confirmed hours of the same day. */
    moments: [
      { label: "Recepción", ...reception }, ...(ceremony ? [{ label: "Ceremonia", ...ceremony }] : []), ...(transport ? [{ label: "Sale el bus", ...transport }] : []),
    ].filter((moment) => moment.date === date).map(({ label, time }) => ({ label, time, hour: hourOf(date, time) })).sort((a, b) => a.time.localeCompare(b.time)),
    date,
    dress: dressCode ? { code: dressCode.code, title: DRESS[dressCode.code].title, text: dressCode.notes ?? DRESS[dressCode.code].text } : null,
    colors: reservedColors(content.details.reservedColors),
    gifts: gifts && gift ? { envelopes: gifts.mode === "cash_envelopes", title: gift.title, text: gifts.details ?? gift.text } : null,
    note: note?.trim() ?? "",
    ...readMedia(data),
    countdown: Boolean(capabilities.countdown),
    /** «Hecha con novi» closes the last section. */
    signed: Boolean(capabilities.noviSignature),
    rsvp: capabilities.noviRsvp ? "novi" as const : whatsapp ? "whatsapp" as const : null,
    whatsapp: whatsapp ? { phone: whatsapp.phone, message: whatsapp.message } : null,
    deadline: whatsapp?.deadline ?? "",
    guest: namesGuest(capabilities) ? data.guest?.name.trim() ?? "" : "",
    greeting: guestGreeting(data),
    noviScene: Boolean(capabilities.noviRsvp) && namesGuest(capabilities),
    footer: [content.footer?.message, content.footer?.hashtag].filter(Boolean).join("\n"),
    focus: data.design.heroFocalPoint,
  };
}
export type Facts = ReturnType<typeof readFacts>;

const SCENES = ["cover", "message", "countdown", "date", "ceremony", "map", "transport", "gallery", "dress", "colors", "gifts", "note", "rsvp"] as const;
export type SceneId = (typeof SCENES)[number];
/** What was not answered is not in the list, and the next section takes its place. */
export function sceneOrder(facts: Facts): SceneId[] {
  const absent: Partial<Record<SceneId, boolean>> = {
    message: !facts.message && !facts.hosts, countdown: !facts.countdown, ceremony: !facts.ceremony, transport: !facts.transport, gallery: !facts.gallery.length,
    dress: !facts.dress, colors: !facts.colors, gifts: !facts.gifts, note: !facts.note,
  };
  return SCENES.filter((id) => !absent[id]);
}

/**
 * Every sentence of the invitation, by section and by the key that ties the
 * page's real text to its place in the scene. The page and the scenes read it
 * from here, so they cannot disagree.
 */
export function sceneCopy(facts: Facts) {
  const { ceremony, reception, transport, dress, colors, gifts } = facts;
  const onAnotherDay = (date: string) => (date === facts.date ? "" : `${format(at(date, "12:00"), { weekday: "long" })} ${dayMonth(date)}`);
  const ceremonyDay = ceremony ? onAnotherDay(ceremony.date) : "", busDay = transport ? onAnotherDay(transport.date) : "";
  const copy: Record<SceneId, Record<string, string>> = {
    cover: { kicker: "Mis XV años", date: `${facts.weekday} ${facts.day} de ${facts.month} de ${facts.year}`, guest: facts.greeting },
    message: { text: facts.message, hosts: facts.hosts && (/invita/i.test(facts.hosts) ? facts.hosts : `Invitan: ${facts.hosts}`) },
    countdown: { title: "Una puntada\npor cada segundo" },
    date: { title: facts.weekday, ...Object.fromEntries(facts.moments.flatMap(({ label, hour }, i) => [[`hour${i}`, hour], [`moment${i}`, label]])) },
    ceremony: ceremony ? { title: "La ceremonia", when: `${ceremonyDay && `${capitalize(ceremonyDay)}, `}${hourOf(ceremony.date, ceremony.time)}, ${ceremony.name}`, address: ceremony.address, link: ceremony.map ? "Cómo llegar" : "" } : {},
    map: { title: reception.name, when: reception.date === facts.date ? "" : `${capitalize(onAnotherDay(reception.date))}, ${hourOf(reception.date, reception.time)}`, address: reception.address, link: reception.map ? "Cómo llegar" : "" },
    transport: transport ? {
      title: "Vamos en bus", when: `Sale ${busDay && `el ${busDay} `}a las ${hourOf(transport.date, transport.time)} Nos encontramos en ${transport.name}.`,
      address: transport.address ?? "", instructions: transport.instructions ?? "", link: "Punto de encuentro",
    } : {},
    gallery: { title: "Mis fotos,\npuntada a puntada", text: facts.gallery.length > 1 ? "Toca una para verla completa" : "Tócala para verla completa" },
    dress: dress ? { title: dress.title, text: dress.text } : {},
    colors: colors ? { title: "Colores reservados", text: `Los guardo para mí y mi familia${colors.spools.length ? "." : ":"}`, written: colors.written, ...Object.fromEntries(colors.spools.map(({ name }, i) => [`spool${i}`, capitalize(name)])) } : {},
    gifts: gifts ? { title: gifts.title, text: gifts.text } : {},
    note: { title: "Para tener\nen cuenta", text: facts.note },
    rsvp: { deadline: facts.deadline && `Respóndeme antes del ${dayMonth(facts.deadline)}`, footer: facts.footer },
  };
  return copy;
}
export type SceneCopy = ReturnType<typeof sceneCopy>;
