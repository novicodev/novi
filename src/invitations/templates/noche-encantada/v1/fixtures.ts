/** The same synthetic onboarding answers as any XV template, confirmed for this design. Never a production selection source. */
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import type { CompileNocheEncantadaInput } from "./compile";
import { nocheEncantadaManifest } from "./manifest";

export function nocheEncantadaFixtureInput(reduced = false): CompileNocheEncantadaInput {
  const { release, variant, defaults } = nocheEncantadaManifest;
  return { ...xvRomanticoFixtureInput(reduced), settings: { revision: 1, release, variant, ...defaults } };
}
