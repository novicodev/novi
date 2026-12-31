/** The same synthetic onboarding answers as any XV template, confirmed for this design. Never a production selection source. */
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import type { CompileHastaLaMedianocheInput } from "./compile";
import { hastaLaMedianocheManifest } from "./manifest";

export function hastaLaMedianocheFixtureInput(reduced = false): CompileHastaLaMedianocheInput {
  const { release, variant, defaults } = hastaLaMedianocheManifest;
  return { ...xvRomanticoFixtureInput(reduced), settings: { revision: 1, release, variant, ...defaults } };
}
