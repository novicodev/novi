import type { Metadata } from "next";
import type { XvData } from "@/invitations/kit/scenes/facts";
import { samples } from "@/invitations/kit/scenes/samples";

type XvDemo = {
  /** The folder of the page, `/invitaciones/<slug>/demo`. */
  slug: string;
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

/** These designs are not in the catalog yet: whoever has the link can open the demo, but search engines leave it out. */
export function xvDemoMetadata({ slug, name, description }: XvDemo): Metadata {
  const url = `https://invitanovi.com/invitaciones/${slug}/demo`;
  return {
    title: `${name} · Mis XV · Renata`,
    description: `${description} Demostración Novi con datos ficticios.`,
    alternates: { canonical: url },
    robots: { index: false },
    openGraph: { title: `${name} · Demostración Novi`, description, type: "website", locale: "es_CO", url },
  };
}
