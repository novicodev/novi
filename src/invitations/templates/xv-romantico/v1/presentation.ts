import { resolveComponentVariant, resolveHeroVariant, type ComponentRecipe } from "@/invitations/kit/variants";

/** Historical v1 recipe: the event portrait stays outside the floral opening. */
export const xvRomanticoV1Components = {
  hero: { supported: ["centered-artwork"], default: "centered-artwork" },
  countdown: { supported: ["classic", "editorial"], default: "classic" },
} as const satisfies ComponentRecipe;

export function resolveXvRomanticoPresentation(countdownVariant?: "classic" | "editorial") {
  const hero = resolveHeroVariant(xvRomanticoV1Components.hero, false);
  if (hero !== "centered-artwork") throw new Error("XV romantico v1 requires centered-artwork");
  return {
    hero,
    countdown: resolveComponentVariant("countdown", countdownVariant === undefined ? "classic" : countdownVariant, xvRomanticoV1Components.countdown.supported),
  };
}
