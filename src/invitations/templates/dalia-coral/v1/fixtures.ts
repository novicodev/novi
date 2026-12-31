/** The same synthetic onboarding answers as any XV template, confirmed for this design. Never a production selection source. */
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import type { CompileDaliaCoralInput } from "./compile";
import { daliaCoralManifest } from "./manifest";

export function daliaCoralFixtureInput(reduced = false): CompileDaliaCoralInput {
  const { release, variant, defaults } = daliaCoralManifest;
  return { ...xvRomanticoFixtureInput(reduced), settings: { revision: 1, release, variant, ...defaults } };
}
