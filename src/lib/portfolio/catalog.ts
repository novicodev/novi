export const portfolioFamilySlugs = [
  "jardin-encantado",
  "vino-editorial",
  "cielo-de-ensueno",
  "tierra-editorial",
  "rosa-ceremonial",
  "xv-romantico",
  "ritual-dorado",
  "cielo-floral",
  "luz-de-gracia",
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
  "jardin-floral",
  "azul-ceremonial",
  "cielo-luminoso",
  "arco-eucaristico",
] as const;

export type PortfolioFamilySlug = (typeof portfolioFamilySlugs)[number];
export type PortfolioVariantSlug = (typeof portfolioVariantSlugs)[number];
export type PortfolioReadiness = "preparing" | "ready";
export type PortfolioDemoKind = "external" | "native";
export type PortfolioEventType = "boda" | "xv" | "cumpleanos" | "otro" | "first-communion";

export type PortfolioVariant = {
  slug: PortfolioVariantSlug;
  name: string;
  thumbnail: string;
  alt: string;
};

export type PortfolioFamily = {
  slug: PortfolioFamilySlug;
  name: string;
  /** Main color shown on the catalog card; detail and request keep `name`. */
  catalogLabel?: string;
  eventType: string;
  /** Editorial discovery only; grants no commercial or production eligibility. */
  catalogEventTypes: readonly PortfolioEventType[];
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
  /** Native demos render in this app; external demos remain operational rewrites. */
  demoKind?: PortfolioDemoKind;
  /** False when the commercial request funnel cannot represent this event yet. */
  requestEnabled?: boolean;
};

/**
 * Public commercial discovery data only. Operational origins, repository
 * identity, deployment IDs, and renderer contracts deliberately live elsewhere.
 */
export const portfolioFamilies: readonly PortfolioFamily[] = [
  {
    slug: "jardin-encantado",
    name: "Jardín verde",
    catalogLabel: "Verde",
    eventType: "XV años",
    catalogEventTypes: ["xv", "boda"],
    requestEventTypes: ["xv", "boda"],
    description: "Un jardín en tonos verdes con luz cálida.",
    tags: ["Natural", "Mágica", "Cálida"],
    thumbnail: "/portfolio/jardin-encantado.webp",
    alt: "Portada de Jardín verde: quince años entre árboles iluminados, con una figura ficticia de espaldas.",
    primaryVariant: "bosque-luminoso",
    variants: [
      {
        slug: "bosque-luminoso",
        name: "Bosque luminoso",
        thumbnail: "/portfolio/jardin-encantado.webp",
        alt: "Portada de Bosque luminoso con vegetación profunda y luz cálida.",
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
    catalogLabel: "Vino",
    eventType: "XV años",
    catalogEventTypes: ["xv"],
    requestEventTypes: ["xv"],
    description: "Color vino, letras protagonistas y detalles en oro rosa.",
    tags: ["Editorial", "Tipográfica", "Intensa"],
    thumbnail: "/portfolio/vino-editorial.webp",
    alt: "Portada de Vino moderno: caligrafía dorada sobre fondo vino y líneas geométricas.",
    primaryVariant: "vino-tipografico",
    variants: [
      {
        slug: "vino-tipografico",
        name: "Vino tipográfico",
        thumbnail: "/portfolio/vino-editorial.webp",
        alt: "Portada tipográfica en vino oscuro con el nombre ficticio Alma en caligrafía dorada.",
      },
    ],
    familyRoute: "/invitaciones/vino-editorial",
    demoRoute: "/invitaciones/vino-editorial/demo",
    readiness: "ready",
  },
  {
    slug: "cielo-de-ensueno",
    name: "Azul lavanda",
    catalogLabel: "Morado",
    eventType: "XV años",
    catalogEventTypes: ["xv"],
    requestEventTypes: ["xv"],
    description: "Azul y lavanda con luna, nubes y destellos.",
    tags: ["Etérea", "Mágica", "Suave"],
    thumbnail: "/portfolio/cielo-de-ensueno.webp",
    alt: "Portada de Azul lavanda: luna violeta y tipografía dorada sobre un cielo estrellado.",
    primaryVariant: "luna-violeta",
    variants: [
      {
        slug: "luna-violeta",
        name: "Luna violeta",
        thumbnail: "/portfolio/cielo-de-ensueno.webp",
        alt: "Portada de Luna violeta con media luna luminosa y nombre ficticio en caligrafía.",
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
    readiness: "ready",
  },
  {
    slug: "tierra-editorial",
    name: "Neutro moderno",
    eventType: "XV años · Cumpleaños",
    catalogEventTypes: ["xv", "cumpleanos"],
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
    catalogLabel: "Rosa",
    eventType: "XV años",
    catalogEventTypes: ["xv"],
    requestEventTypes: ["xv"],
    description: "Rosa suave, flores y detalles claros.",
    tags: ["Delicada", "Romántica", "Luminosa"],
    thumbnail: "/portfolio/rosa-ceremonial.webp",
    alt: "Portada de Rosa floral: flores rosadas, tul claro y nombre ficticio en tonos malva.",
    primaryVariant: "tul-floral",
    variants: [
      {
        slug: "tul-floral",
        name: "Tul floral",
        thumbnail: "/portfolio/rosa-ceremonial.webp",
        alt: "Portada de Tul floral con flores asimétricas y caligrafía sobre fondo rosa pálido.",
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
    slug: "xv-romantico", name: "XV romántico", eventType: "XV años", catalogEventTypes: ["xv"], requestEventTypes: ["xv"],
    description: "Papelería floral, fecha protagonista y fotografía editorial.", tags: ["Romántica", "Floral"],
    thumbnail: "/invitation-releases/xv-romantico/v1/floral.webp", alt: "Flores rosas y tul sobre papel marfil, sin datos de clientes.",
    primaryVariant: "jardin-floral", variants: [{ slug: "jardin-floral", name: "Jardín floral", thumbnail: "/invitation-releases/xv-romantico/v1/floral.webp", alt: "Arte floral sintético de la release romántica." }],
    familyRoute: "/invitaciones/xv-romantico", demoRoute: "/invitaciones/xv-romantico/demo", readiness: "preparing",
  },
  {
    slug: "ritual-dorado",
    name: "Azul y dorado",
    eventType: "XV años",
    catalogEventTypes: ["xv"],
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
  {
    slug: "cielo-floral",
    name: "Cielo floral",
    catalogLabel: "Azul",
    eventType: "XV años",
    catalogEventTypes: ["xv"],
    requestEventTypes: ["xv"],
    description: "Flores lavanda, luz de luna y una atmósfera de cuento.",
    tags: ["Etérea", "Floral", "Soñadora"],
    thumbnail: "/portfolio/cielo-floral.webp",
    alt: "Escena azul y lavanda con flores, luna y luz dorada.",
    primaryVariant: "cielo-luminoso",
    variants: [
      {
        slug: "cielo-luminoso",
        name: "Cielo luminoso",
        thumbnail: "/portfolio/cielo-floral.webp",
        alt: "Flores lavanda y luz de luna sobre un paisaje azul de fantasía.",
      },
    ],
    familyRoute: "/invitaciones/cielo-floral",
    demoRoute: "/invitaciones/cielo-floral/demo",
    readiness: "ready",
  },
  {
    slug: "luz-de-gracia",
    name: "Luz de Gracia",
    eventType: "Primera Comunión",
    catalogEventTypes: ["first-communion"],
    requestEventTypes: [],
    description: "Marfil, olivo y oro antiguo para una Primera Comunión.",
    tags: ["Ceremonial", "Luminosa", "Íntima"],
    thumbnail: "/portfolio/luz-de-gracia.webp",
    alt: "Portada de Luz de Gracia: arco marfil y oro antiguo con trigo, olivo y cruz y el nombre ficticio María Isabella.",
    primaryVariant: "arco-eucaristico",
    variants: [
      {
        slug: "arco-eucaristico",
        name: "Arco eucarístico",
        thumbnail: "/portfolio/luz-de-gracia.webp",
        alt: "Arco ceremonial marfil con trigo, cruz y tipografía serif para una Primera Comunión.",
      },
    ],
    familyRoute: "/invitaciones/luz-de-gracia",
    demoRoute: "/invitaciones/luz-de-gracia/demo",
    readiness: "preparing",
    demoKind: "native",
    requestEnabled: false,
  },
];

export function getPortfolioFamily(slug: string) {
  return portfolioFamilies.find((family) => family.slug === slug);
}

/** Designs with a verified public demo, with the featured designs first. */
const featuredDemoSlugs: readonly PortfolioFamilySlug[] = [
  "jardin-encantado",
  "rosa-ceremonial",
  "cielo-floral",
];

const readyPortfolioDemos = portfolioFamilies.filter((family) => family.readiness === "ready");

export const availablePortfolioDemos = [
  ...featuredDemoSlugs.flatMap((slug) => readyPortfolioDemos.filter((family) => family.slug === slug)),
  ...readyPortfolioDemos.filter((family) => !featuredDemoSlugs.includes(family.slug)),
];

/** Demos that can be reviewed before their commercial intake exists. */
export const previewPortfolioDemos = portfolioFamilies.filter(
  (family) => family.readiness === "preparing" && family.demoKind === "native",
);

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
