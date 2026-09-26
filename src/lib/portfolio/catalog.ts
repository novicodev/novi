export const portfolioInvitationSlugs = [
  "noche-de-gala",
  "jardin-encantado",
  "rosa-ceremonial",
  "cielo-de-ensueno",
  "tierra-editorial",
  "romance-dorado",
] as const;

export type PortfolioInvitationSlug = (typeof portfolioInvitationSlugs)[number];

export type PortfolioInvitation = {
  slug: PortfolioInvitationSlug;
  title: string;
  eventType: string;
  visualWorld: string;
  description: string;
  thumbnail: string;
  thumbnailAlt: string;
  demoUrl: string;
  tags: readonly string[];
  available: boolean;
};

/**
 * Commercial discovery data only. Delivery technology, repository identity,
 * deployment IDs and rendering contracts deliberately live elsewhere.
 */
export const portfolioInvitations = [
  {
    slug: "noche-de-gala",
    title: "Noche de gala",
    eventType: "XV años",
    visualWorld: "noche_de_gala",
    description: "Contraste profundo, tipografía editorial y detalles dorados para una celebración de noche.",
    thumbnail: "/portfolio/noche-de-gala.svg",
    thumbnailAlt: "Composición editorial oscura con marco marfil y destellos dorados.",
    demoUrl: "/invitaciones/noche-de-gala",
    tags: ["Elegante", "Oscura", "Dramática"],
    available: true,
  },
  {
    slug: "jardin-encantado",
    title: "Jardín encantado",
    eventType: "XV años · Boda",
    visualWorld: "jardin_encantado",
    description: "Verdes naturales, luz cálida y una atmósfera de jardín serena y envolvente.",
    thumbnail: "/portfolio/jardin-encantado.svg",
    thumbnailAlt: "Composición verde bosque con arcos botánicos y luz cálida.",
    demoUrl: "/invitaciones/jardin-encantado",
    tags: ["Natural", "Mágica", "Cálida"],
    available: false,
  },
  {
    slug: "rosa-ceremonial",
    title: "Rosa ceremonial",
    eventType: "XV años",
    visualWorld: "rosa_ceremonial",
    description: "Rosa empolvado, marfil y champagne en una dirección delicada, luminosa y formal.",
    thumbnail: "/portfolio/rosa-ceremonial.svg",
    thumbnailAlt: "Composición rosa empolvado con halo marfil y líneas champagne.",
    demoUrl: "/invitaciones/rosa-ceremonial",
    tags: ["Delicada", "Romántica", "Luminosa"],
    available: false,
  },
  {
    slug: "cielo-de-ensueno",
    title: "Cielo de ensueño",
    eventType: "XV años",
    visualWorld: "cielo_de_ensueno",
    description: "Azules brumosos, lavanda y reflejos de luz para una invitación etérea y soñadora.",
    thumbnail: "/portfolio/cielo-de-ensueno.svg",
    thumbnailAlt: "Composición azul y lavanda con luna, nubes suaves y pequeños destellos.",
    demoUrl: "/invitaciones/cielo-de-ensueno",
    tags: ["Etérea", "Mágica", "Suave"],
    available: false,
  },
  {
    slug: "tierra-editorial",
    title: "Tierra editorial",
    eventType: "XV años · Cumpleaños",
    visualWorld: "tierra_editorial",
    description: "Papel, piedra y tinta con una composición sobria para una celebración contemporánea.",
    thumbnail: "/portfolio/tierra-editorial.svg",
    thumbnailAlt: "Composición en papel, piedra y tinta con bloques editoriales superpuestos.",
    demoUrl: "/invitaciones/tierra-editorial",
    tags: ["Moderna", "Íntima", "Editorial"],
    available: false,
  },
  {
    slug: "romance-dorado",
    title: "Romance dorado",
    eventType: "Boda · XV años",
    visualWorld: "romance_dorado",
    description: "Ornamentos clásicos, tonos vino y acentos dorados con una presencia de cuento.",
    thumbnail: "/portfolio/romance-dorado.svg",
    thumbnailAlt: "Composición vino oscuro con rosa ornamental y detalles dorados.",
    demoUrl: "/invitaciones/romance-dorado",
    tags: ["Romántica", "Clásica", "Teatral"],
    available: false,
  },
] as const satisfies readonly PortfolioInvitation[];

export function getPortfolioInvitation(slug: string) {
  return portfolioInvitations.find((invitation) => invitation.slug === slug);
}
