export const portfolioFamilySlugs = [
  "jardin-encantado",
  "vino-editorial",
  "cielo-de-ensueno",
  "tierra-editorial",
  "rosa-ceremonial",
  "ritual-dorado",
] as const;

export const portfolioVariantSlugs = [
  "bosque-luminoso",
  "atardecer",
  "vino-tipografico",
  "luna-violeta",
  "noche-estrellada",
  "azul-etereo",
  "tinta-y-piedra",
  "tul-floral",
  "retrato-suave",
  "ornamental",
  "azul-ceremonial",
] as const;

export type PortfolioFamilySlug = (typeof portfolioFamilySlugs)[number];
export type PortfolioVariantSlug = (typeof portfolioVariantSlugs)[number];
export type PortfolioReadiness = "preparing" | "ready";
export type PortfolioEventType = "boda" | "xv" | "cumpleanos" | "otro";

export type PortfolioVariant = {
  slug: PortfolioVariantSlug;
  name: string;
  thumbnail: string;
  alt: string;
};

export type PortfolioFamily = {
  slug: PortfolioFamilySlug;
  name: string;
  eventType: string;
  /** Closed request event types implied by this family when the mapping is unambiguous. */
  requestEventTypes: readonly PortfolioEventType[];
  description: string;
  tags: readonly string[];
  thumbnail: string;
  alt: string;
  primaryVariant: PortfolioVariantSlug;
  variants: readonly PortfolioVariant[];
  familyRoute: `/invitaciones/${PortfolioFamilySlug}`;
  demoRoute: `/invitaciones/${PortfolioFamilySlug}/demo`;
  readiness: PortfolioReadiness;
};

/**
 * Public commercial discovery data only. Operational origins, repository
 * identity, deployment IDs, and renderer contracts deliberately live elsewhere.
 */
export const portfolioFamilies: readonly PortfolioFamily[] = [
  {
    slug: "jardin-encantado",
    name: "Jardín verde",
    eventType: "XV años · Boda",
    requestEventTypes: ["xv", "boda"],
    description: "Un jardín en tonos verdes con luz cálida.",
    tags: ["Natural", "Mágica", "Cálida"],
    thumbnail: "/portfolio/jardin-encantado.svg",
    alt: "Composición verde bosque con arcos botánicos y luz cálida.",
    primaryVariant: "bosque-luminoso",
    variants: [
      {
        slug: "bosque-luminoso",
        name: "Bosque luminoso",
        thumbnail: "/portfolio/jardin-encantado.svg",
        alt: "Bosque verde profundo atravesado por una luz cálida.",
      },
      {
        slug: "atardecer",
        name: "Atardecer",
        thumbnail: "/portfolio/jardin-encantado-atardecer.svg",
        alt: "Jardín cálido iluminado por tonos suaves de atardecer.",
      },
    ],
    familyRoute: "/invitaciones/jardin-encantado",
    demoRoute: "/invitaciones/jardin-encantado/demo",
    readiness: "ready",
  },
  {
    slug: "vino-editorial",
    name: "Vino moderno",
    eventType: "XV años",
    requestEventTypes: ["xv"],
    description: "Color vino, letras protagonistas y detalles en oro rosa.",
    tags: ["Editorial", "Tipográfica", "Intensa"],
    thumbnail: "/portfolio/vino-editorial.svg",
    alt: "Composición tipográfica en vino profundo con detalles oro rosa.",
    primaryVariant: "vino-tipografico",
    variants: [
      {
        slug: "vino-tipografico",
        name: "Vino tipográfico",
        thumbnail: "/portfolio/vino-editorial.svg",
        alt: "Tipografía protagonista sobre superficies vino con acentos oro rosa.",
      },
    ],
    familyRoute: "/invitaciones/vino-editorial",
    demoRoute: "/invitaciones/vino-editorial/demo",
    readiness: "ready",
  },
  {
    slug: "cielo-de-ensueno",
    name: "Azul lavanda",
    eventType: "XV años",
    requestEventTypes: ["xv"],
    description: "Azul y lavanda con luna, nubes y destellos.",
    tags: ["Etérea", "Mágica", "Suave"],
    thumbnail: "/portfolio/cielo-de-ensueno.svg",
    alt: "Composición azul y lavanda con luna, nubes suaves y pequeños destellos.",
    primaryVariant: "luna-violeta",
    variants: [
      {
        slug: "luna-violeta",
        name: "Luna violeta",
        thumbnail: "/portfolio/cielo-de-ensueno.svg",
        alt: "Umbral celeste violeta iluminado por una luna amplia.",
      },
      {
        slug: "noche-estrellada",
        name: "Noche estrellada",
        thumbnail: "/portfolio/cielo-de-ensueno-noche-estrellada.svg",
        alt: "Cielo nocturno profundo cubierto de destellos estelares.",
      },
      {
        slug: "azul-etereo",
        name: "Azul etéreo",
        thumbnail: "/portfolio/cielo-de-ensueno-azul-etereo.svg",
        alt: "Capas de azul luminoso con una atmósfera ligera y brumosa.",
      },
    ],
    familyRoute: "/invitaciones/cielo-de-ensueno",
    demoRoute: "/invitaciones/cielo-de-ensueno/demo",
    readiness: "preparing",
  },
  {
    slug: "tierra-editorial",
    name: "Neutro moderno",
    eventType: "XV años · Cumpleaños",
    requestEventTypes: ["xv", "cumpleanos"],
    description: "Tonos neutros, papel y tinta en un diseño sencillo.",
    tags: ["Moderna", "Íntima", "Editorial"],
    thumbnail: "/portfolio/tierra-editorial.svg",
    alt: "Composición en papel, piedra y tinta con bloques editoriales superpuestos.",
    primaryVariant: "tinta-y-piedra",
    variants: [
      {
        slug: "tinta-y-piedra",
        name: "Tinta y piedra",
        thumbnail: "/portfolio/tierra-editorial.svg",
        alt: "Papel claro, piedra y tinta oscura organizados con amplio espacio negativo.",
      },
    ],
    familyRoute: "/invitaciones/tierra-editorial",
    demoRoute: "/invitaciones/tierra-editorial/demo",
    readiness: "preparing",
  },
  {
    slug: "rosa-ceremonial",
    name: "Rosa floral",
    eventType: "XV años",
    requestEventTypes: ["xv"],
    description: "Rosa suave, flores y detalles claros.",
    tags: ["Delicada", "Romántica", "Luminosa"],
    thumbnail: "/portfolio/rosa-ceremonial.svg",
    alt: "Composición rosa empolvado con halo marfil y líneas champagne.",
    primaryVariant: "tul-floral",
    variants: [
      {
        slug: "tul-floral",
        name: "Tul floral",
        thumbnail: "/portfolio/rosa-ceremonial.svg",
        alt: "Tul translúcido, luz crema y flores asimétricas sobre rosa empolvado.",
      },
      {
        slug: "retrato-suave",
        name: "Retrato suave",
        thumbnail: "/portfolio/rosa-ceremonial-retrato-suave.svg",
        alt: "Marco ceremonial de luz suave y flores delicadas para un retrato.",
      },
      {
        slug: "ornamental",
        name: "Ornamental",
        thumbnail: "/portfolio/rosa-ceremonial-ornamental.svg",
        alt: "Ornamentos florales rosados y champagne sobre una superficie marfil.",
      },
    ],
    familyRoute: "/invitaciones/rosa-ceremonial",
    demoRoute: "/invitaciones/rosa-ceremonial/demo",
    readiness: "ready",
  },
  {
    slug: "ritual-dorado",
    name: "Azul y dorado",
    eventType: "XV años",
    requestEventTypes: ["xv"],
    description: "Azul profundo y adornos dorados para una celebración elegante.",
    tags: ["Ceremonial", "Dorada", "Teatral"],
    thumbnail: "/portfolio/ritual-dorado.svg",
    alt: "Portal ceremonial azul profundo con detalles dorados y luz teatral.",
    primaryVariant: "azul-ceremonial",
    variants: [
      {
        slug: "azul-ceremonial",
        name: "Azul ceremonial",
        thumbnail: "/portfolio/ritual-dorado.svg",
        alt: "Portal azul profundo enmarcado por ornamentos dorados ceremoniales.",
      },
    ],
    familyRoute: "/invitaciones/ritual-dorado",
    demoRoute: "/invitaciones/ritual-dorado/demo",
    readiness: "preparing",
  },
];

export function getPortfolioFamily(slug: string) {
  return portfolioFamilies.find((family) => family.slug === slug);
}

/** Designs with a verified public demo. Keep unavailable demos out of discovery. */
export const availablePortfolioDemos = portfolioFamilies.filter((family) => family.readiness === "ready");

/** @deprecated Use the family-named exports for new portfolio work. */
export const portfolioInvitationSlugs = portfolioFamilySlugs;
/** @deprecated Use PortfolioFamilySlug. */
export type PortfolioInvitationSlug = PortfolioFamilySlug;
/** @deprecated Use PortfolioFamily. */
export type PortfolioInvitation = PortfolioFamily;
/** @deprecated Use portfolioFamilies. */
export const portfolioInvitations = portfolioFamilies;
/** @deprecated Use getPortfolioFamily. */
export const getPortfolioInvitation = getPortfolioFamily;
