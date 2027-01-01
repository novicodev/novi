import type { CommercialAddonId } from "@/lib/commercial/addons";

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
  "cuento-de-hadas",
  "hilo-azul",
  "vitral",
  "jardin-de-papel",
  "dalia-coral",
  "olivo",
  "noche-encantada",
  "azahar",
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
  "castillo",
  "bordado",
  "vidriera",
  "recorte",
  "flor-gigante",
  "papeleria",
  "medianoche",
  "tallada",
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
  /** Public catalog number ("01"). Permanent: never reassigned, even if the design is retired. */
  number: string;
  /** Short descriptive tag shown next to the number; not the design's identity. */
  name: string;
  eventType: string;
  /** Editorial discovery only; grants no commercial or production eligibility. */
  catalogEventType: PortfolioEventType;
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
  /** Extras nobody can deliver with this design, so the configurator never offers them. */
  unavailableAddons?: readonly CommercialAddonId[];
  /** Line with its own base price and its own place in the catalog. Without one, the design is a classic. */
  collection?: PortfolioCollection;
};

/** "Invitaciones en movimiento": scenes that draw themselves while the guest scrolls. */
export type PortfolioCollection = "en-movimiento";

/**
 * Public commercial discovery data only. Operational origins, repository
 * identity, deployment IDs, and renderer contracts deliberately live elsewhere.
 */
export const portfolioFamilies: readonly PortfolioFamily[] = [
  {
    slug: "jardin-encantado",
    number: "01",
    name: "Jardín verde",
    eventType: "XV años",
    catalogEventType: "xv",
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
    number: "02",
    name: "Moño rosa",
    eventType: "XV años",
    catalogEventType: "xv",
    requestEventTypes: ["xv"],
    description: "Un moño de satén, rosas en acuarela y detalles en oro rosa.",
    tags: ["Romántica", "Floral", "Delicada"],
    thumbnail: "/portfolio/vino-editorial.webp",
    alt: "Portada de Moño rosa: moño de satén y rosas en acuarela alrededor del nombre ficticio Alma.",
    primaryVariant: "vino-tipografico",
    variants: [
      {
        slug: "vino-tipografico",
        name: "Moño de satén",
        thumbnail: "/portfolio/vino-editorial.webp",
        alt: "Portada en crema y rosa con moño, marco en oro rosa y el nombre ficticio Alma en caligrafía.",
      },
    ],
    familyRoute: "/invitaciones/vino-editorial",
    demoRoute: "/invitaciones/vino-editorial/demo",
    demoKind: "native",
    readiness: "ready",
  },
  {
    slug: "cielo-de-ensueno",
    number: "03",
    name: "Azul lavanda",
    eventType: "XV años",
    catalogEventType: "xv",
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
    number: "04",
    name: "Neutro moderno",
    eventType: "XV años · Cumpleaños",
    catalogEventType: "xv",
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
    number: "05",
    name: "Rosa floral",
    eventType: "XV años",
    catalogEventType: "xv",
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
    slug: "xv-romantico", number: "06", name: "XV romántico", eventType: "XV años", catalogEventType: "xv", requestEventTypes: ["xv"],
    description: "Papelería floral, fecha protagonista y fotografía editorial.", tags: ["Romántica", "Floral"],
    thumbnail: "/invitation-releases/xv-romantico/v1/floral.webp", alt: "Flores rosas y tul sobre papel marfil, sin datos de clientes.",
    primaryVariant: "jardin-floral", variants: [{ slug: "jardin-floral", name: "Jardín floral", thumbnail: "/invitation-releases/xv-romantico/v1/floral.webp", alt: "Arte floral sintético de la release romántica." }],
    familyRoute: "/invitaciones/xv-romantico", demoRoute: "/invitaciones/xv-romantico/demo", readiness: "preparing",
  },
  {
    slug: "ritual-dorado",
    number: "07",
    name: "Azul y dorado",
    eventType: "XV años",
    catalogEventType: "xv",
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
    number: "08",
    name: "Cielo floral",
    eventType: "XV años",
    catalogEventType: "xv",
    requestEventTypes: ["xv"],
    description: "Flores lavanda, luz de luna y una atmósfera de cuento.",
    tags: ["Etérea", "Floral", "Soñadora"],
    thumbnail: "/portfolio/cielo-floral.webp",
    alt: "Portada de Cielo floral: glicinas y campo de lavanda bajo una luna llena con el nombre ficticio Alma.",
    primaryVariant: "cielo-luminoso",
    variants: [
      {
        slug: "cielo-luminoso",
        name: "Cielo luminoso",
        thumbnail: "/portfolio/cielo-floral.webp",
        alt: "Luna llena con el nombre ficticio Alma, glicinas y un campo de lavanda de noche.",
      },
    ],
    familyRoute: "/invitaciones/cielo-floral",
    demoRoute: "/invitaciones/cielo-floral/demo",
    readiness: "ready",
  },
  {
    slug: "luz-de-gracia",
    number: "09",
    name: "Luz de Gracia",
    eventType: "Primera Comunión",
    catalogEventType: "first-communion",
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
  {
    slug: "cuento-de-hadas",
    number: "10",
    name: "Cuento de hadas",
    eventType: "XV años",
    catalogEventType: "xv",
    requestEventTypes: ["xv"],
    description: "Un castillo que se abre al bajar y una tarde azul que termina de noche.",
    tags: ["Mágica", "Animada", "Azul"],
    thumbnail: "/portfolio/cuento-de-hadas.webp",
    alt: "Portada de Cuento de hadas: quinceañera ilustrada de espaldas frente a un castillo azul y el nombre ficticio Isabella.",
    primaryVariant: "castillo",
    variants: [
      {
        slug: "castillo",
        name: "Castillo",
        thumbnail: "/portfolio/cuento-de-hadas.webp",
        alt: "Portada de Castillo con una quinceañera ilustrada frente a un castillo y caligrafía azul.",
      },
    ],
    familyRoute: "/invitaciones/cuento-de-hadas",
    demoRoute: "/invitaciones/cuento-de-hadas/demo",
    readiness: "ready",
    demoKind: "native",
  },
  {
    slug: "hilo-azul",
    number: "12",
    name: "Hilo azul",
    eventType: "XV años",
    catalogEventType: "xv",
    requestEventTypes: ["xv"],
    description: "Tu historia bordada con hilo rojo sobre tela, con tu foto impresa en azul.",
    tags: ["Artesanal", "Animada", "Azul"],
    thumbnail: "/portfolio/hilo-azul.webp",
    alt: "Portada de Hilo azul: foto impresa en azul sobre tela, flores bordadas y el nombre ficticio Renata en hilo rojo.",
    primaryVariant: "bordado",
    variants: [
      {
        slug: "bordado",
        name: "Bordado",
        thumbnail: "/portfolio/hilo-azul.webp",
        alt: "Quinceañera ficticia de espaldas en tonos azules, con flores bordadas al lado y el nombre Renata cosido en rojo.",
      },
    ],
    familyRoute: "/invitaciones/hilo-azul",
    demoRoute: "/invitaciones/hilo-azul/demo",
    readiness: "ready",
    demoKind: "native",
    unavailableAddons: ["animated-envelope"],
    collection: "en-movimiento",
  },
  {
    slug: "vitral",
    number: "13",
    name: "Vitral",
    eventType: "XV años",
    catalogEventType: "xv",
    requestEventTypes: ["xv"],
    description: "Flores, ventanas y nombre en vidrio de color, que se iluminan mientras bajas.",
    tags: ["Luminosa", "Animada", "Colorida"],
    thumbnail: "/portfolio/vitral.webp",
    alt: "Portada de Vitral: flores de vidrio de color alrededor de una foto en un jardín y el nombre ficticio Renata en vidrio.",
    primaryVariant: "vidriera",
    variants: [
      {
        slug: "vidriera",
        name: "Vidriera",
        thumbnail: "/portfolio/vitral.webp",
        alt: "Quinceañera ficticia de espaldas en un jardín de noche, enmarcada por rosas y glicinas de vidrio.",
      },
    ],
    familyRoute: "/invitaciones/vitral",
    demoRoute: "/invitaciones/vitral/demo",
    readiness: "ready",
    demoKind: "native",
    unavailableAddons: ["animated-envelope"],
    collection: "en-movimiento",
  },
  {
    slug: "jardin-de-papel",
    number: "14",
    name: "Jardín de papel",
    eventType: "XV años",
    catalogEventType: "xv",
    requestEventTypes: ["xv"],
    description: "Un jardín de papel recortado que se recorre de principio a fin.",
    tags: ["Floral", "Animada", "Delicada"],
    thumbnail: "/portfolio/jardin-de-papel.webp",
    alt: "Portada de Jardín de papel: letras XV recortadas entre flores de papel sobre fondo verde y el nombre ficticio Renata.",
    primaryVariant: "recorte",
    variants: [
      {
        slug: "recorte",
        name: "Recorte",
        thumbnail: "/portfolio/jardin-de-papel.webp",
        alt: "Letras XV como ventanas de papel, con flores de colores arriba y abajo sobre verde profundo.",
      },
    ],
    familyRoute: "/invitaciones/jardin-de-papel",
    demoRoute: "/invitaciones/jardin-de-papel/demo",
    readiness: "ready",
    demoKind: "native",
    unavailableAddons: ["animated-envelope"],
    collection: "en-movimiento",
  },
  {
    slug: "dalia-coral",
    number: "15",
    name: "Dalia coral",
    eventType: "XV años",
    catalogEventType: "xv",
    requestEventTypes: ["xv"],
    description: "Una dalia coral que te acompaña en cada parte de la invitación.",
    tags: ["Floral", "Animada", "Coral"],
    thumbnail: "/portfolio/dalia-coral.webp",
    alt: "Portada de Dalia coral: una flor coral muy grande sobre fondo durazno y el nombre ficticio Renata.",
    primaryVariant: "flor-gigante",
    variants: [
      {
        slug: "flor-gigante",
        name: "Flor gigante",
        thumbnail: "/portfolio/dalia-coral.webp",
        alt: "Flor coral en el centro de una página durazno, con el nombre Renata en letra vino.",
      },
    ],
    familyRoute: "/invitaciones/dalia-coral",
    demoRoute: "/invitaciones/dalia-coral/demo",
    readiness: "ready",
    demoKind: "native",
    unavailableAddons: ["animated-envelope"],
    collection: "en-movimiento",
  },
  {
    slug: "olivo",
    number: "16",
    name: "Olivo",
    eventType: "Boda",
    catalogEventType: "boda",
    requestEventTypes: ["boda"],
    description: "La papelería de tu boda, con ramas de olivo y la luz de una ventana sobre el papel.",
    tags: ["Sobria", "Animada", "Verde"],
    thumbnail: "/portfolio/olivo.webp",
    alt: "Portada de Olivo: los nombres ficticios Elena y Tomás en tinta verde sobre papel marfil, con ramas de olivo y la luz de una ventana.",
    primaryVariant: "papeleria",
    variants: [
      {
        slug: "papeleria",
        name: "Papelería",
        thumbnail: "/portfolio/olivo.webp",
        alt: "Papel marfil con los nombres Elena y Tomás, ramas de olivo al pie y la sombra de una ventana.",
      },
    ],
    familyRoute: "/invitaciones/olivo",
    demoRoute: "/invitaciones/olivo/demo",
    readiness: "ready",
    demoKind: "native",
    unavailableAddons: ["animated-envelope"],
    collection: "en-movimiento",
  },
  {
    slug: "noche-encantada",
    number: "17",
    name: "Noche encantada",
    eventType: "XV años",
    catalogEventType: "xv",
    requestEventTypes: ["xv"],
    description: "Una noche de cuento: una luz convierte la calabaza en carroza y te lleva al baile en el castillo.",
    tags: ["Mágica", "Animada", "Azul"],
    thumbnail: "/portfolio/noche-encantada.webp",
    alt: "Portada de Noche encantada: el nombre ficticio Renata en letras claras sobre un castillo frente a una luna enorme, con una calabaza junto al lago.",
    primaryVariant: "medianoche",
    variants: [
      {
        slug: "medianoche",
        name: "Medianoche",
        thumbnail: "/portfolio/noche-encantada.webp",
        alt: "Noche violeta con un castillo delante de la luna, un lago, una calabaza y el nombre Renata.",
      },
    ],
    familyRoute: "/invitaciones/noche-encantada",
    demoRoute: "/invitaciones/noche-encantada/demo",
    readiness: "ready",
    demoKind: "native",
    unavailableAddons: ["animated-envelope"],
    collection: "en-movimiento",
  },
  {
    slug: "azahar",
    number: "18",
    name: "Azahar",
    eventType: "Boda",
    catalogEventType: "boda",
    requestEventTypes: ["boda"],
    description: "Su historia tallada en una pared clara, con tres figuras que ustedes escogen. Dos ramas bajan a los lados y florecen juntas al confirmar.",
    tags: ["Sobria", "Animada", "Blanca"],
    thumbnail: "/portfolio/azahar.webp",
    alt: "Portada de Azahar: los nombres ficticios Elena y Tomás tallados en una pared clara, entre una rama de azahar y una de jazmín.",
    primaryVariant: "tallada",
    variants: [
      {
        slug: "tallada",
        name: "Tallada",
        thumbnail: "/portfolio/azahar.webp",
        alt: "Pared de cal con los nombres Elena y Tomás tallados y una rama a cada lado, con la luz de la mañana.",
      },
    ],
    familyRoute: "/invitaciones/azahar",
    demoRoute: "/invitaciones/azahar/demo",
    readiness: "ready",
    demoKind: "native",
    unavailableAddons: ["animated-envelope"],
    collection: "en-movimiento",
  },
];

/** Public design code, e.g. "N°01". */
export function designCode(family: Pick<PortfolioFamily, "number">) {
  return `N°${family.number}`;
}

/** Public variant code, e.g. "01-A"; letters follow the family's variant order. */
export function variantCode(family: Pick<PortfolioFamily, "number" | "variants">, variantSlug: string) {
  const index = family.variants.findIndex(({ slug }) => slug === variantSlug);
  return index < 0 ? designCode(family) : `${family.number}-${String.fromCharCode(65 + index)}`;
}

/** Label used wherever a design is named: "N°01 Jardín verde". */
export function designLabel(family: Pick<PortfolioFamily, "number" | "name">) {
  return `${designCode(family)} ${family.name}`;
}

/** Variant label: "01-A Bosque luminoso". */
export function variantLabel(family: Pick<PortfolioFamily, "number" | "variants">, variant: Pick<PortfolioVariant, "slug" | "name">) {
  return `${variantCode(family, variant.slug)} ${variant.name}`;
}

/** Full selection label: "N°01 Jardín verde · 01-A Bosque luminoso". */
export function selectionLabel(family: Pick<PortfolioFamily, "number" | "name" | "variants">, variant: Pick<PortfolioVariant, "slug" | "name">) {
  return `${designLabel(family)} · ${variantLabel(family, variant)}`;
}

export function getPortfolioFamily(slug: string) {
  return portfolioFamilies.find((family) => family.slug === slug);
}

/**
 * Display label for a stored design/variant pair (for example a request quote).
 * Falls back to the stored names when the design is no longer in the catalog.
 */
export function storedSelectionLabel(design: { id: string; name: string }, variant: { id: string; name: string }) {
  const family = getPortfolioFamily(design.id);
  const match = family?.variants.find(({ slug }) => slug === variant.id);
  return family && match ? selectionLabel(family, match) : `${design.name} · ${variant.name}`;
}

/** Designs with a verified public demo, with the featured designs first. */
const featuredDemoSlugs: readonly PortfolioFamilySlug[] = [
  "cuento-de-hadas",
  "jardin-encantado",
  "vino-editorial",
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
