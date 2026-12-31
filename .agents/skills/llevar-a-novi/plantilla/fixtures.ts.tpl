/** The same synthetic onboarding answers as any XV template, confirmed for this design. Never a production selection source. */
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import type { Compile__Pascal__Input } from "./compile";
import { __camel__Manifest } from "./manifest";

export function __camel__FixtureInput(reduced = false): Compile__Pascal__Input {
  const { release, variant, defaults } = __camel__Manifest;
  return { ...xvRomanticoFixtureInput(reduced), settings: { revision: 1, release, variant, ...defaults } };
}
