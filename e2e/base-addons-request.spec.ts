import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { loginAsAdmin } from "./helpers/auth";
import { hashOnboardingToken } from "../src/lib/onboarding/access";

test.use({ channel: "chromium" });
const env = loadTestEnv();
const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

for (const width of [390, 1440]) {
  test(`public addon intention and reviewed catalog quote at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/invitaciones/rosa-ceremonial/configurar?variant=tul-floral");
    await page.getByRole("button", { name: "Rechazar", exact: true }).click();
    await expect(page.getByRole("checkbox", { name: "Añadir música", exact: true })).toBeEnabled();
    await expect(page.getByRole("checkbox", { name: "Añadir galería de fotos", exact: true })).toBeEnabled();
    await expect(page.getByRole("checkbox", { name: "Añadir sobre animado", exact: true })).toBeEnabled();
    await expect(page.getByText(/te escribimos para confirmar contigo los extras/i)).toBeVisible();
    await page.getByRole("checkbox", { name: "Añadir gestión de invitados", exact: true }).check();
    await page.screenshot({ path: testInfo.outputPath(`configuration-${width}.png`), fullPage: true });
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    const summary = page.getByRole("region", { name: "Resumen de tu solicitud" });
    await expect(summary).toContainText("$89.800");
    await expect(summary).toContainText("RSVP Novi sustituye");
    const contact = `${crypto.randomUUID()}@novi.test`;
    await page.getByLabel("Tu nombre", { exact: true }).fill("Synthetic delivery request");
    await page.getByRole("button", { name: "Email", exact: true }).click();
    await page.getByLabel("Tu email", { exact: true }).fill(contact);
    await page.getByLabel("Acepto que Novi me contacte sobre esta solicitud.").check();
    let stalePrice = true;
    await page.route("**/request?*", async (route) => {
      const body = route.request().postData();
      if (stalePrice && route.request().method() === "POST" && body?.includes('"reviewedQuote"')) {
        stalePrice = false;
        await route.continue({ postData: body.replace('"total":89800', '"total":1') });
      } else await route.continue();
    });
    await page.getByRole("button", { name: "Enviar solicitud", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "La cotización cambió" })).toBeVisible();
    await expect(summary).toContainText("$89.800");
    await page.getByRole("button", { name: "Aceptar nuevo total y enviar solicitud", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Recibimos tu solicitud" })).toBeVisible();
    const request = await service.from("service_requests").select("project_id,requested_addons,commercial_snapshot").eq("contact_value", contact).single();
    expect(request.data).toMatchObject({ project_id: null, requested_addons: ["novi-rsvp"], commercial_snapshot: { total: 89800 } });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
}

for (const destination of ["novi", "astro"] as const) {
  test(`explicit ${destination} close validates support before creating hierarchy`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 900 });
    const contact = `${crypto.randomUUID()}@novi.test`;
    const request = await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
      idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "Synthetic close", contact_channel: "email", contact_value: contact,
      event_type: "xv", consent_at: new Date().toISOString(), source: "e2e", status: "qualified", catalog_design_id: "rosa-ceremonial" }).select("id").single();
    expect(request.error).toBeNull();
    await loginAsAdmin(page);
    await page.goto(`/admin/requests/${request.data!.id}`);
    const close = page.getByRole("button", { name: /^(Confirmar pedido|Intentar de nuevo)$/ });
    await close.click();
    await expect(page.getByRole("status").filter({ hasText: "Escribe el nombre del evento. Elige la versión del diseño." })).toBeVisible();
    await page.getByLabel("Nombre del evento").fill("XV Synthetic close");
    if (destination === "novi") await page.getByLabel("Versión", { exact: true }).selectOption("tul-floral");
    await page.getByLabel("Dónde se arma").selectOption(destination);
    if (destination === "astro") {
      await page.getByRole("checkbox", { name: "Música", exact: false }).check();
      await page.getByRole("checkbox", { name: "Galería de fotos", exact: false }).check();
      await expect(page.getByLabel("Versión", { exact: true })).toHaveValue("");
    } else {
      await expect(page.getByRole("checkbox", { name: "Música", exact: false })).toHaveCount(0);
      await expect(page.getByText("No disponibles con Rosa floral en Novi: Música, Galería de fotos y Sobre animado.")).toBeVisible();
      let forge = true;
      await page.route("**/admin/requests/*", async (route) => {
        const body = route.request().postData();
        if (forge && route.request().method() === "POST" && body?.includes('"confirmedAddonIds"')) {
          await route.continue({ postData: body.replace('"confirmedAddonIds":[]', '"confirmedAddonIds":["music"]') });
        } else await route.continue();
      });
      await close.click();
      await expect(page.getByRole("alert").filter({ hasText: "no ejecuta" })).toBeVisible();
      expect((await service.from("service_requests").select("project_id").eq("id", request.data!.id).single()).data?.project_id).toBeNull();
      forge = false;
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`close-${destination}.png`), fullPage: true });
    await close.click();
    await expect(page.getByRole("link", { name: "Abrir pedido", exact: true })).toBeVisible();
    const row = (await service.from("service_requests").select("project_id").eq("id", request.data!.id).single()).data!;
    const project = (await service.from("projects").select("order_id,production_settings").eq("id", row.project_id).single()).data!;
    expect(project.production_settings).toBeNull();
    const order = (await service.from("orders").select("commercial_snapshot").eq("id", project.order_id).single()).data!;
    expect(order.commercial_snapshot).toMatchObject({ variant: destination === "astro" ? null : { id: "tul-floral" }, delivery: { destination } });
    if (destination === "astro") {
      await page.goto(`/admin/projects/${row.project_id}?tab=diseno`);
      await expect(page.getByRole("status").filter({ hasText: "Entrega Astro confirmada" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Generar configuración", exact: true })).toBeDisabled();
      await page.goto(`/admin/projects/${row.project_id}`);
      await expect(page.getByText("Destino de entrega: Astro", { exact: true })).toBeVisible();
    }
  });
}
