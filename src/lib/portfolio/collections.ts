import type { PortfolioCollection, PortfolioFamily } from "./catalog";

/** How the catalog introduces each collection. Its price lives in `commercial/pricing.ts`. */
export const catalogCollections = [
  {
    id: "en-movimiento",
    name: "Invitaciones en movimiento",
    lead: "Invitaciones",
    accent: "en movimiento",
    description: "El hilo se cose, el vidrio se ilumina, el papel se despliega y la flor te acompaña mientras bajas.",
  },
] as const satisfies readonly { id: PortfolioCollection; name: string; lead: string; accent: string; description: string }[];

/** Files of `public/portfolio/movimiento`: a five-second walk through the demo and its first frame. */
export const motionPreview = (family: Pick<PortfolioFamily, "slug">) => ({
  video: `/portfolio/movimiento/${family.slug}.mp4`,
  poster: `/portfolio/movimiento/${family.slug}.webp`,
});
