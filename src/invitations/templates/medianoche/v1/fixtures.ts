/** The same synthetic onboarding answers as any XV template, confirmed for this design. Never a production selection source. */
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import type { CompileMedianocheInput } from "./compile";
import { medianocheManifest } from "./manifest";

export function medianocheFixtureInput(reduced = false): CompileMedianocheInput {
  const { release, variant, defaults } = medianocheManifest;
  return { ...xvRomanticoFixtureInput(reduced), settings: { revision: 1, release, variant, ...defaults } };
}
