/**
 * Server-side switch for simplified production (ADR 0035, #367). Read at
 * request time so the same build serves both flows; never a NEXT_PUBLIC value.
 */
export function isSimpleProductionEnabled(env: Record<string, string | undefined> = process.env) {
  const value = env.NOVI_SIMPLE_PRODUCTION?.trim().toLowerCase();
  return value === "1" || value === "true";
}

/** The pilot release is the only one the simplified actions accept. */
export const SIMPLE_PRODUCTION_DESIGN_ID = "rosa-ceremonial";

export function usesSimpleProduction(catalogDesignId: string | null | undefined, env?: Record<string, string | undefined>) {
  return catalogDesignId === SIMPLE_PRODUCTION_DESIGN_ID && isSimpleProductionEnabled(env);
}
