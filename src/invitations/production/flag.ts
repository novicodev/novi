/**
 * Server-side switch for simplified production (ADR 0035, #367). Read at
 * request time so the same build serves both flows; never a NEXT_PUBLIC value.
 */
const OFF_VALUES = new Set(["0", "false", "off", "no"]);

export function isSimpleProductionEnabled(env: Record<string, string | undefined> = process.env) {
  // On by default since the pilot (#368); only an explicit off value disables it.
  const value = env.NOVI_SIMPLE_PRODUCTION?.trim().toLowerCase() ?? "";
  return !OFF_VALUES.has(value);
}

/** Designs that save, preview and publish without the approval flow. */
export const SIMPLE_PRODUCTION_DESIGN_IDS: readonly string[] = ["rosa-ceremonial", "cuento-de-hadas", "vino-editorial", "hilo-azul", "vitral", "jardin-de-papel", "dalia-coral", "olivo", "noche-encantada", "azahar"];

export function usesSimpleProduction(catalogDesignId: string | null | undefined, env?: Record<string, string | undefined>) {
  return catalogDesignId != null && SIMPLE_PRODUCTION_DESIGN_IDS.includes(catalogDesignId) && isSimpleProductionEnabled(env);
}
