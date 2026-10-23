import { resolveComponentVariant, resolveHeroVariant, type ComponentRecipe } from "@/invitations/kit/variants";

/** Historical v1 recipe: never change these defaults for existing documents. */
export const rosaV1Components = {
  hero: { supported: ["centered-artwork", "split-portrait"], default: "centered-artwork", withPortrait: "split-portrait" },
  countdown: { supported: ["classic", "editorial"], default: "classic" },
} as const satisfies ComponentRecipe;

export function resolveRosaPresentation(hasPortrait: boolean) {
  return {
    hero: resolveHeroVariant(rosaV1Components.hero, hasPortrait),
    countdown: resolveComponentVariant("countdown", rosaV1Components.countdown.default, rosaV1Components.countdown.supported),
  };
}
