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
    await expect(page.getByRole("region", { name: "Tu selección" })).toContainText("Música");
    await expect(page.getByRole("region", { name: "Tu selección" })).toContainText("Sobre animado");
    await expect(page.getByRole("region", { name: "Tu selección" })).toContainText("$29.800");
    await expect(page.getByRole("region", { name: "Tu selección" })).toContainText("$59.900");
    await expect(page.getByRole("region", { name: "Tu selección" })).toContainText("$89.700");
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
    await page.getByLabel("Acepto que Novi me contacte sobre esta solicitud.").check();
    await page.screenshot({ path: testInfo.outputPath(`request-${width}.png`), fullPage: true });
    await page.getByRole("button", { name: "Enviar solicitud", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Recibimos tu solicitud" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("habilitaremos tu formulario privado");
    const env = loadTestEnv(); const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const request = await service.from("service_requests").select("id,requested_addons,requested_package_id,project_id,catalog_design_id").eq("contact_value", contact).single();
    expect(request.error).toBeNull();
    expect(request.data).toMatchObject({ requested_addons: ["music", "animated-envelope"], requested_package_id: null, project_id: null, catalog_design_id: "cielo-floral" });
    expect((await service.from("request_intakes").select("request_id").eq("request_id", request.data!.id)).data).toEqual([]);
    expect(errors).toEqual([]);
  });
}
