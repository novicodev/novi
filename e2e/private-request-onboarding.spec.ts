import { expect, test } from "@playwright/test";
import { makeRunId } from "./helpers/naming";

/**
 * private-request-project-onboarding E2E (2026-09-02, ADR-0011):
 * /request (RequestForm) → service_request (new) → admin califica → Crear proyecto → /start/:token → wizard privado → finalizar → ready
 */
test.describe("private request → conversion → onboarding", () => {
  test("request creates only solicitud (no proyecto) y expone referencia opaca", async ({ page }) => {
    const runId = makeRunId();
    await page.goto("/request");
    // /request muestra RequestForm, no el wizard declarativo público
    await expect(page.getByRole("heading", { name: /Solicita tu invitación/i })).toBeVisible();
    // El wizard de tipo cards no debe estar en la ruta pública
    await expect(page.getByTestId("type-card-boda")).toHaveCount(0);
    await expect(page.getByTestId("wizard-shell")).toHaveCount(0);

    // Completar RequestForm (campos del formulario comercial)
    await page.getByLabel(/Nombre completo/i).fill(`E2E ${runId}`);
    // Contact channel + value: try email path
    const emailInput = page.getByLabel(/Email/i);
    if (await emailInput.count()) await emailInput.fill(`e2e-${runId}@example.com`);
    const msg = page.getByLabel(/Mensaje/i);
    if (await msg.count()) await msg.fill("Solicitud E2E para flujo privado");
    const consent = page.getByLabel(/Acepto/i);
    if (await consent.count()) await consent.check();
    else {
      const cb = page.locator('input[type="checkbox"]').first();
      if (await cb.count()) await cb.check();
    }
    await page.getByRole("button", { name: /Solicitar|Enviar solicitud/i }).click();
    // Éxito expone referencia opaca, no borrador/slug
    await expect(page.getByTestId("request-success")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("request-success")).not.toContainText("borrador", { timeout: 5_000 });
  });

  test("start con token inválido/revocado es indistinguible", async ({ page }) => {
    await page.goto("/start/invalid-token-1234567890abcdef1234567890");
    await expect(page.getByRole("heading", { name: /Enlace no disponible/i })).toBeVisible();
    await page.goto("/start/00000000-0000-0000-0000-000000000000");
    await expect(page.getByRole("heading", { name: /Enlace no disponible/i })).toBeVisible();
  });

  test.skip("doble conversión no duplica (requiere supabase local + admin)", async () => {
    // Requiere: crear service_request, calificar a qualified, convertir dos veces y verificar mismo project_id
    // Cubierto en tests/integration/private-project-onboarding.test.ts
  });

  test.skip("checkpoint reanudable y finalización draft→ready (requiere token válido)", async () => {
    // Secuencia completa: /request → admin qualified → Crear proyecto → /start/:token
    // → guardar secciones (event/brief) → recargar → reanuda en siguiente sección → assets → finalizar → ready
  });

  test.skip("eliminación de asset scope por token (requiere token válido)", async () => {
    // Subir asset vía uploadProjectOnboardingAsset → listar → eliminar → verificar borrado de storage y row
  });
});
