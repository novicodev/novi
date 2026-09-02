import { expect, type Page } from "@playwright/test";
import { generateSlug } from "../../src/lib/slug";

/**
 * Shared wizard consumer (WU-2): complete the PUBLIC wizard end-to-end
 * (Boda card → "Tu evento" → "Información" → "Revisar" → "Enviar solicitud")
 * and return its predictable internal draft slug for admin-routing specs. The
 * public UI intentionally never exposes that slug. Used by specs that need a real draft
 * (e.g. slug-routing) without re-pinning every anchor — the canonical anchor
 * assertions live in create-project-draft.spec.ts.
 *
 * WU-3: optional `fields` fills extra "Tu evento" questions (location /
 * guestCount) when a spec needs a project event with those answers persisted
 * (e.g. the admin correction flow). Backward compatible — omitted keys are
 * skipped.
 */
export async function createDraftViaWizard(
  page: Page,
  opts: {
    name: string;
    email: string;
    fields?: { location?: string; guestCount?: string };
  },
): Promise<string> {
  await page.goto("/request");
  await page.getByTestId("type-card-boda").click();
  await page.getByLabel("Tu nombre completo", { exact: true }).fill(opts.name);
  await page.getByLabel("Email", { exact: true }).fill(opts.email);
  const phoneInput = page.getByLabel("Teléfono / WhatsApp", { exact: true });
  if (await phoneInput.count()) await phoneInput.fill("+54 9 11 5555-0101");
  await page.getByLabel("Nombres de los novios", { exact: true }).fill("Ana y Luis");
  await page.getByLabel("Fecha", { exact: true }).fill("2030-06-15");
  if (opts.fields?.location) {
    await page.getByLabel("Lugar", { exact: true }).fill(opts.fields.location);
  }
  if (opts.fields?.guestCount) {
    await page.getByLabel("Cantidad de invitados", { exact: true }).fill(opts.fields.guestCount);
  }
  await page.getByRole("button", { name: "Continuar" }).click();
  const isLargeParty = ["100", "120", "150", "200"].includes(opts.fields?.guestCount ?? "");
  await expect(
    page.getByRole("heading", { name: isLargeParty ? "Celebración grande" : "Celebración íntima" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "Información" })).toBeVisible();
  // Información fields are optional/gated by package; fill minimal to ensure we can advance
  const mensaje = page.getByLabel("Mensaje", { exact: true });
  if (await mensaje.count()) await mensaje.fill("¡Hola!");
  const bienvenida = page.getByLabel("Bienvenida", { exact: true });
  if (await bienvenida.count()) await bienvenida.fill("Bienvenidos");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByTestId("brief-screen")).toBeVisible();
  await page.getByLabel("Describe tu idea en pocas palabras", { exact: true }).fill("Resumen helper para el flujo de creación.");
  await page.getByRole("button", { name: "Continuar con los detalles" }).click();
  await page.getByRole("button", { name: "Guardar y continuar" }).click();
  await expect(page.getByTestId("assets-screen")).toBeVisible();
  await page.getByRole("button", { name: "Continuar sin archivos" }).click();
  await expect(page.getByTestId("review-screen")).toBeVisible();
  await expect(page.getByTestId("review-brief")).toContainText("Helper brief", { timeout: 5_000 });
  await expect(page.getByTestId("package-select")).toContainText("Básico", { timeout: 10_000 });
  await expect(page.getByTestId("template-select")).toContainText("Basic Event", { timeout: 10_000 });
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.getByTestId("submission-success")).toBeVisible({ timeout: 15_000 });
  return generateSlug(`${opts.name} boda`);
}
