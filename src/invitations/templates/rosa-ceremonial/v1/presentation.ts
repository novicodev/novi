import { resolveComponentVariant, resolveHeroVariant, type ComponentRecipe } from "@/invitations/kit/variants";

/** Historical v1 recipe: never change these defaults for existing documents. */
export const rosaV1Components = {
  hero: { supported: ["centered-artwork", "split-portrait"], default: "centered-artwork", withPortrait: "split-portrait" },
  countdown: { supported: ["classic", "editorial"], default: "classic" },
} as const satisfies ComponentRecipe;

export function resolveRosaPresentation(hasPortrait: boolean, countdownVariant?: "classic" | "editorial") {
  return {
    hero: resolveHeroVariant(rosaV1Components.hero, hasPortrait),
    countdown: resolveComponentVariant("countdown", countdownVariant === undefined ? "classic" : countdownVariant, rosaV1Components.countdown.supported),
  };
}
