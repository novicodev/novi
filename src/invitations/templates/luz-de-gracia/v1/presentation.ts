import { resolveComponentVariant, resolveHeroVariant, type ComponentRecipe } from "@/invitations/kit/variants";

/** Historical v1 recipe: never change these defaults for an existing document. */
export const luzV1Components = {
  hero: { supported: ["centered-artwork"], default: "centered-artwork" },
  countdown: { supported: ["classic"], default: "classic" },
} as const satisfies ComponentRecipe;

export function resolveLuzPresentation() {
  return {
    hero: resolveHeroVariant(luzV1Components.hero, false),
    countdown: resolveComponentVariant(
      "countdown",
      luzV1Components.countdown.default,
      luzV1Components.countdown.supported,
    ),
  };
}
