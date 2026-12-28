import type { Metadata } from "next";
import { getPortfolioFamily, type PortfolioFamilySlug } from "@/lib/portfolio/catalog";
import { designPicture } from "@/lib/shareMetadata";
import type { XvData } from "@/invitations/kit/scenes/facts";
import { samples } from "@/invitations/kit/scenes/samples";

type XvDemo = {
  /** The folder of the page, `/invitaciones/<slug>/demo`. */
  slug: PortfolioFamilySlug;
  name: string;
  /** What someone reads when the link is shared. */
  description: string;
};

const { completo, normal } = samples;
const RENATA = "Cumplo quince años y quiero celebrarlos con la gente que más quiero. Gracias por ser parte de este día.";

/** Invented answers to every question of the XV form that a design can show, with a short name for the cover. */
export function xvDemoData(photo: string, message = RENATA): XvData {
  return {
    ...completo,
    content: {
      ...completo.content,
      hero: normal.content.hero,
      narrative: { opening: { paragraphs: [message] } },
      details: { ...completo.content.details, reservedColors: { tokens: ["white", "gold", "pink"], other: "lila" }, gifts: normal.content.details.gifts },
      footer: { hashtag: "#LosXVdeRenata" },
    },
    assets: [{ role: "hero", src: photo, alt: "Quinceañera ficticia" }, ...completo.assets],
    guest: null,
  };
}

export function xvDemoMetadata({ slug, name, description }: XvDemo): Metadata {
  const url = `https://invitanovi.com/invitaciones/${slug}/demo`;
  return {
    title: `${name} · Mis XV · Renata`,
    description: `${description} Demostración Novi con datos ficticios.`,
    alternates: { canonical: url },
    openGraph: { title: `${name} · Demostración Novi`, description, siteName: "Novi", type: "website", locale: "es_CO", url, images: [designPicture(getPortfolioFamily(slug)!)] },
  };
}
