import type { Metadata } from "next";
import type { PortfolioFamily } from "@/lib/portfolio/catalog";

/** Public address of Novi. A pull request preview shows its own images, which production does not have yet. */
export const metadataBase = new URL(process.env.VERCEL_ENV === "preview" && process.env.VERCEL_BRANCH_URL
  ? `https://${process.env.VERCEL_BRANCH_URL}` : "https://invitanovi.com");

/** Every shared picture is a JPEG of this size, light enough for WhatsApp to show it large. */
const picture = (url: string, alt: string) => ({ url, alt, width: 1200, height: 630, type: "image/jpeg" });

/** What someone sees when the page of a design or its demo is shared. */
export const designPicture = (family: Pick<PortfolioFamily, "slug" | "alt">) => picture(`/brand/compartir/disenos/${family.slug}.jpg`, family.alt);

/** Templates with their own picture for the invitations already sold. It never shows a client's name, photo or date. */
export const invitationPictures: Readonly<Record<string, string>> = {
  "hilo-azul": "Mis XV, bordado con hilo rojo sobre tela",
  vitral: "Mis XV en vidrio de color, junto a una ventana de flores",
  "jardin-de-papel": "Letras XV entre flores de papel recortado",
  "dalia-coral": "Mis XV junto a una dalia coral",
  "noche-encantada": "Mis XV sobre un castillo frente a la luna",
  olivo: "Nos casamos, en papel marfil con ramas de olivo",
  azahar: "Nos casamos, tallado en una pared clara entre dos ramas",
  "cuento-de-hadas": "Mis XV frente a un castillo azul",
  "vino-editorial": "Mis XV entre un moño de satén y rosas",
};

const DEFAULT_TIME_ZONE = "America/Bogota";
/** "Sábado 20 de noviembre de 2027", or empty when the date cannot be read. */
function longDate(startsAt: string, timeZone = DEFAULT_TIME_ZONE) {
  const date = new Date(startsAt);
  if (Number.isNaN(date.getTime())) return "";
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-CO", { timeZone, ...options }).format(date);
  const weekday = part({ weekday: "long" });
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${part({ day: "numeric" })} de ${part({ month: "long" })} de ${part({ year: "numeric" })}`;
}

type SharedEvent = { startsAt: string; timeZone?: string; venue: { name: string } };
/** "Sábado 20 de noviembre de 2027 · Casa Alhelí". */
export const eventLine = ({ startsAt, timeZone, venue }: SharedEvent) => [longDate(startsAt, timeZone), venue.name.trim()].filter(Boolean).join(" · ");

/** Metadata of a published invitation. The address never carries the personal token of a guest. */
export function invitationMetadata({ slug, title, description, template }: { slug: string; title: string; description: string; template?: string }): Metadata {
  const alt = template && Object.hasOwn(invitationPictures, template) ? invitationPictures[template] : undefined;
  const image = alt ? picture(`/brand/compartir/invitaciones/${template}.jpg`, alt) : picture("/brand/compartir/invitaciones/novi.jpg", "Tienes una invitación");
  return {
    title: `${title} — Novi`,
    description,
    openGraph: { title, description, url: `/${slug}`, siteName: "Novi", locale: "es_CO", type: "website", images: [image] },
  };
}
