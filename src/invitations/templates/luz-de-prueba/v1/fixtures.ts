/** The same synthetic onboarding answers as any XV template, confirmed for this design. Never a production selection source. */
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import type { CompileLuzDePruebaInput } from "./compile";
import { luzDePruebaManifest } from "./manifest";

export function luzDePruebaFixtureInput(reduced = false): CompileLuzDePruebaInput {
  const { release, variant, defaults } = luzDePruebaManifest;
  return { ...xvRomanticoFixtureInput(reduced), settings: { revision: 1, release, variant, ...defaults } };
}
