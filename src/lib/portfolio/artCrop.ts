import type { CSSProperties } from "react";

/** How to crop each cover so its subject stays inside the arch. */
const crops: Record<string, CSSProperties> = {
  "/portfolio/cuento-de-hadas.webp": { objectPosition: "50% 60%" },
  // Slight zoom hides the pale strip at the bottom of the capture.
  "/portfolio/jardin-encantado.webp": { objectPosition: "50% 0", transform: "scale(1.07)", transformOrigin: "50% 0" },
  "/portfolio/cielo-floral.webp": { objectPosition: "50% 0" },
};

export const artCrop = (thumbnail: string): CSSProperties => crops[thumbnail] ?? { objectPosition: "50% 40%" };
