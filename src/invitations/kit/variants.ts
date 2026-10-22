import { z } from "zod";

/** Closed presentation vocabulary. This registry never grants a capability. */
export const componentVariantSchemas = {
  hero: z.enum(["centered-artwork", "split-portrait"]),
  countdown: z.enum(["classic", "editorial"]),
};
type Component = keyof typeof componentVariantSchemas;
export type ComponentVariant<C extends Component> = z.infer<(typeof componentVariantSchemas)[C]>;
export type VariantDeclaration<C extends Component> = {
  supported: readonly ComponentVariant<C>[];
  default: ComponentVariant<C>;
};
export type HeroRecipe = VariantDeclaration<"hero"> & { withPortrait?: "split-portrait" };
export type ComponentRecipe = { hero: HeroRecipe; countdown: VariantDeclaration<"countdown"> };

/** Explicit requests have no default or silent substitution. */
export function resolveComponentVariant<C extends Component>(component: C, requested: unknown, supported: readonly ComponentVariant<C>[]): ComponentVariant<C> {
  const parsed = componentVariantSchemas[component].parse(requested) as ComponentVariant<C>;
  if (!supported.includes(parsed)) throw new Error(`Unsupported ${component} variant: ${parsed}`);
  return parsed;
}

/** A release-owned media condition, not a configurable rule engine. */
export function resolveHeroVariant(recipe: HeroRecipe, hasPortrait: boolean): ComponentVariant<"hero"> {
  const variant = resolveComponentVariant("hero", hasPortrait && recipe.withPortrait ? recipe.withPortrait : recipe.default, recipe.supported);
  if (variant === "split-portrait" && !hasPortrait) throw new Error("split-portrait requires a portrait");
  return variant;
}
