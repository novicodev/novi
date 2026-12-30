import { getPortfolioFamily, type PortfolioFamily, type PortfolioFamilySlug } from "./catalog";

/**
 * Designs of the home page, in the order they appear. The first is the first impression and its
 * neighbours are seen with it, so a wedding is in view from the start. Hilo azul and Vitral show the
 * same sample photo: keep another design between them. A design that leaves the catalog leaves this list.
 */
const landingSlugs: readonly PortfolioFamilySlug[] = ["jardin-de-papel", "olivo", "hilo-azul", "dalia-coral", "vitral"];

export const landingDesigns: readonly PortfolioFamily[] = landingSlugs.flatMap((slug) => {
  const family = getPortfolioFamily(slug);
  return family?.readiness === "ready" ? family : [];
});

/** Files of `public/portfolio/portada`: the cover in the proportion of the arch, and a six-second walk that starts on it. */
export const landingArt = (family: Pick<PortfolioFamily, "slug">) => ({
  image: `/portfolio/portada/${family.slug}.webp`,
  video: `/portfolio/portada/${family.slug}.mp4`,
});
