/** The same synthetic onboarding answers as any XV template, confirmed for this design. Never a production selection source. */
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import type { CompileZapatillaDeCristalInput } from "./compile";
import { zapatillaDeCristalManifest } from "./manifest";

export function zapatillaDeCristalFixtureInput(reduced = false): CompileZapatillaDeCristalInput {
  const { release, variant, defaults } = zapatillaDeCristalManifest;
  return { ...xvRomanticoFixtureInput(reduced), settings: { revision: 1, release, variant, ...defaults } };
}
