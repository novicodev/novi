/** The same synthetic onboarding answers as any XV template, confirmed for this design. Never a production selection source. */
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import type { CompileFarolitosInput } from "./compile";
import { farolitosManifest } from "./manifest";

export function farolitosFixtureInput(reduced = false): CompileFarolitosInput {
  const { release, variant, defaults } = farolitosManifest;
  return { ...xvRomanticoFixtureInput(reduced), settings: { revision: 1, release, variant, ...defaults } };
}
