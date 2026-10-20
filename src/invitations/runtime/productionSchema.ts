/** Missing production schema must block mutations, never select another renderer. */
export function isProductionSchemaMissing(error: { code?: string; message?: string } | null): boolean {
  return Boolean(error && (["42703", "PGRST202", "PGRST204"].includes(error.code ?? "")));
}
export const PRODUCTION_UNAVAILABLE = "Producción temporalmente no disponible. El equipo debe completar la actualización antes de continuar.";
