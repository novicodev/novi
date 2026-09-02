import { generateSlug } from "../../src/lib/slug";
import type { Page } from "@playwright/test";

/**
 * DEPRECATED helper (ADR-0011): creaba un proyecto vía wizard público en /request.
 * Ahora /request solo crea service_requests; la jerarquía se crea vía conversión
 * administrativa (qualified → Crear proyecto) y el wizard es privado en /start/:token.
 *
 * Este helper queda como stub para specs legadas; nuevos specs deben usar el flujo
 * private-request-onboarding: submit RequestForm → admin califica → convertServiceRequest → /start/:token.
 * Para specs que aún necesitan un slug determinístico sin DB, se conserva el cálculo de slug.
 */
export async function createDraftViaWizard(
  _page: Page,
  opts: {
    name: string;
    email: string;
    fields?: { location?: string; guestCount?: string };
  },
): Promise<string> {
  // Ya no navega el wizard público (no existe en /request). Devuelve un slug
  // predecible para callers que solo necesitan una referencia estable.
  void _page;
  return generateSlug(`${opts.name} boda`);
}

/** Helper futuro: crear proyecto vía conversión admin + token (requiere supabase local + admin session). */
export async function createProjectViaConversion(_page: Page, _opts: { requestId: string }): Promise<string> {
  throw new Error("createProjectViaConversion requires a local Supabase admin session — ver private-request-onboarding.spec.ts");
}
