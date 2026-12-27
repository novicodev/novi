/** The same synthetic onboarding answers as any XV template, confirmed for this design. Never a production selection source. */
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import type { CompileJardinDePapelInput } from "./compile";
import { jardinDePapelManifest } from "./manifest";

export function jardinDePapelFixtureInput(reduced = false): CompileJardinDePapelInput {
  const { release, variant, defaults } = jardinDePapelManifest;
  return { ...xvRomanticoFixtureInput(reduced), settings: { revision: 1, release, variant, ...defaults } };
}
