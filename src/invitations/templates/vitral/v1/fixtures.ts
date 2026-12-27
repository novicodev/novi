/** The same synthetic onboarding answers as any XV template, confirmed for this design. Never a production selection source. */
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import type { CompileVitralInput } from "./compile";
import { vitralManifest } from "./manifest";

export function vitralFixtureInput(reduced = false): CompileVitralInput {
  const { release, variant, defaults } = vitralManifest;
  return { ...xvRomanticoFixtureInput(reduced), settings: { revision: 1, release, variant, ...defaults } };
}
