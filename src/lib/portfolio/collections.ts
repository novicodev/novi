import type { CatalogEventType } from "./catalogFilters";
import type { PortfolioCollection, PortfolioFamily } from "./catalog";

/** How the catalog introduces each collection. Its price lives in `commercial/pricing.ts`. */
export const catalogCollections = [
  {
    id: "en-movimiento",
    name: "Invitaciones en movimiento",
    lead: "Invitaciones",
    accent: "en movimiento",
    short: "En movimiento",
    /** What moves in the designs of each celebration. */
    description: {
      xv: "El hilo se cose, el vidrio se ilumina, el papel se despliega, la flor te acompaña y la calabaza se vuelve carroza mientras bajas.",
      boda: "Las hojas pasan una sobre otra, dos ramas se acercan mientras bajas y, al confirmar, la tarjeta se guarda en su sobre o las ramas florecen.",
    },
  },
] as const satisfies readonly { id: PortfolioCollection; name: string; lead: string; accent: string; short: string; description: Partial<Record<CatalogEventType, string>> }[];

/** What the second filter of the catalog offers: each collection, and the classics, which are the designs without one. */
export type CatalogLine = PortfolioCollection | "clasicas";
export const catalogLines: readonly { id: CatalogLine; label: string }[] = [
  ...catalogCollections.map(({ id, short }) => ({ id, label: short })),
  { id: "clasicas", label: "Clásicas" },
];
export const catalogLine = (family: Pick<PortfolioFamily, "collection">): CatalogLine => family.collection ?? "clasicas";

/** Files of `public/portfolio/movimiento`: a five-second walk through the demo and its first frame. */
export const motionPreview = (family: Pick<PortfolioFamily, "slug">) => ({
  video: `/portfolio/movimiento/${family.slug}.mp4`,
  poster: `/portfolio/movimiento/${family.slug}.webp`,
});
