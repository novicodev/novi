import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";

test.use({ channel: "chromium" });

for (const width of [390, 1440]) {
  test(`Cielo floral with music and envelope requests review at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/request?design=cielo-floral");
    await expect(page).toHaveURL(/\/invitaciones\/cielo-floral\/configurar/);
    await page.getByRole("checkbox", { name: "Añadir música", exact: true }).check();
    await page.getByRole("checkbox", { name: "Añadir sobre animado", exact: true }).check();
    await page.screenshot({ path: testInfo.outputPath(`configuration-${width}.png`), fullPage: true });
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page).toHaveURL(/\/request\?/);
    await expect(page.getByRole("region", { name: "Resumen de tu solicitud" })).toContainText("Música");
    await expect(page.getByRole("region", { name: "Resumen de tu solicitud" })).toContainText("Sobre animado");
    await expect(page.getByRole("region", { name: "Resumen de tu solicitud" })).toContainText("$9.900");
    await expect(page.getByRole("region", { name: "Resumen de tu solicitud" })).toContainText("$59.900");
    await expect(page.getByRole("region", { name: "Resumen de tu solicitud" })).toContainText("$89.700");
    await expect(page.getByText("No tienes que pagar ahora.", { exact: false })).toBeVisible();
    await expect(page.getByText("Plan solicitado", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("checkbox")).toHaveCount(1);
    const contact = `cielo-${crypto.randomUUID()}@novi.test`;
    await page.getByRole("button", { name: "Enviar solicitud", exact: true }).click();
    await expect(page.getByText("Escribe tu nombre (entre 2 y 100 caracteres).", { exact: true })).toBeVisible();
    await expect(page.getByText("Escribe un número de WhatsApp válido, con código de país.", { exact: true })).toBeVisible();
    await expect(page.getByText("Acepta que Novi te contacte para enviar la solicitud.", { exact: true })).toBeVisible();
    await page.getByLabel("Tu nombre", { exact: true }).fill("Cielo prueba");
    await page.getByRole("button", { name: "Email", exact: true }).click();
    await page.getByLabel("Tu email", { exact: true }).fill(contact);
    await expect(page.getByLabel("Tu email", { exact: true })).toHaveAttribute("type", "email");
    await expect(page.getByRole("button", { name: "Seleccionar fecha", exact: true })).toContainText("dd/mm/aaaa");
    await page.getByLabel("Tipo de evento").selectOption("otro");
    await expect(page.getByRole("region", { name: "Resumen de tu solicitud" })).toContainText("Otro");
    await page.locator("#request-date").fill("2030-06-15");
    await page.getByLabel("¿Qué te gustaría contarnos? (opcional)").fill("Conservar esta nota");
    await page.getByLabel("Acepto que Novi me contacte sobre esta solicitud.").check();
    await expect(page.getByRole("region", { name: "Resumen de tu solicitud" })).toContainText("15/06/2030");
    await page.getByRole("button", { name: "Volver a configurar", exact: true }).click();
    await expect(page.getByRole("button", { name: "Enviar solicitud", exact: true })).toBeHidden();
    await page.getByRole("checkbox", { name: "Añadir galería de fotos", exact: true }).check();
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByLabel("Tu nombre", { exact: true })).toHaveValue("Cielo prueba");
    await expect(page.getByLabel("Tu email", { exact: true })).toHaveValue(contact);
    await expect(page.getByLabel("Tipo de evento")).toHaveValue("otro");
    await expect(page.locator("#request-date")).toHaveValue("2030-06-15");
    await expect(page.getByLabel("¿Qué te gustaría contarnos? (opcional)")).toHaveValue("Conservar esta nota");
    await expect(page.getByLabel("Acepto que Novi me contacte sobre esta solicitud.")).toBeChecked();
    await expect(page.getByRole("region", { name: "Resumen de tu solicitud" })).toContainText("$104.600");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByLabel("Acepto que Novi me contacte sobre esta solicitud.").check();
    await page.screenshot({ path: testInfo.outputPath(`request-${width}.png`), fullPage: true });
    // Exercise server re-review from a stale/tampered submitted amount.
    let altered = false;
    await page.route("**/request?*", async (route) => {
      const postData = route.request().postData();
      if (!altered && route.request().method() === "POST" && postData?.includes('"reviewedQuote"')) {
        altered = true;
        await route.continue({ postData: postData.replace('"total":104600', '"total":1') });
      } else await route.continue();
    });
    await page.getByRole("button", { name: "Enviar solicitud", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "La cotización cambió" })).toContainText("La cotización cambió");
    await expect(page.getByRole("heading", { name: "Recibimos tu solicitud" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Resumen de tu solicitud" })).toContainText("$104.600");
    await page.getByRole("button", { name: "Aceptar nuevo total y enviar solicitud", exact: true }).click();
    expect(altered).toBe(true);
    await expect(page.getByRole("heading", { name: "Recibimos tu solicitud" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("habilitaremos tu formulario privado");
    const env = loadTestEnv(); const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const request = await service.from("service_requests").select("id,requested_addons,requested_package_id,project_id,catalog_design_id,commercial_snapshot,event_type").eq("contact_value", contact).single();
    expect(request.error).toBeNull();
    expect(request.data).toMatchObject({ requested_addons: ["music", "animated-envelope", "photo-gallery"], requested_package_id: null, project_id: null, catalog_design_id: "cielo-floral", event_type: "otro", commercial_snapshot: { version: 1, total: 104600, currency: "COP", addons: [{ id: "music", price: 9900 }, { id: "photo-gallery", price: 14900 }, { id: "animated-envelope", price: 19900 }] } });
    expect((await service.from("request_intakes").select("request_id").eq("request_id", request.data!.id)).data).toEqual([]);
    expect(errors).toEqual([]);
  });
}
