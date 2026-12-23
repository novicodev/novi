import type { CatalogEventType } from "./catalogFilters";

/**
 * Events offered by hand while no template exists. They have no demo, quote or
 * configurator: the only action is writing to Novi. Numbers follow the catalog
 * rule and are never reassigned.
 */
export const madeToOrderDesigns = [
  {
    number: "11",
    catalogEventType: "boda",
    thumbnail: "/portfolio/boda-olivo.webp",
    alt: "Sobre de boda verde olivo con sello dorado",
    description: "La creamos contigo, a partir de cómo imaginan ese día. Este es un ejemplo para que veas el estilo. Te confirmamos el precio por WhatsApp.",
    whatsappMessage: "Hola, quiero una invitación de boda como la N°11.",
  },
] as const satisfies readonly {
  number: string;
  catalogEventType: CatalogEventType;
  thumbnail: string;
  alt: string;
  description: string;
  whatsappMessage: string;
}[];
