import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
test.use({ channel: "chromium" });

for (const width of [390, 1440]) {
  test(`public intake and scoped admin confirmation at ${width}px`, async ({ page }, testInfo) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height: 900 });
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const runId = crypto.randomUUID();
    let packageId: string | undefined; let requestId: string | undefined; let projectId: string | undefined;
    const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
    try {
      const pkg = await service.from("packages").insert({ slug: `public-${runId}`, name: `Plan prueba ${width}`, price: 99999, capabilities: ["hosts", "dress_code", "gifts", "photos"] }).select("id").single();
      expect(pkg.error).toBeNull(); packageId = pkg.data!.id;
      await page.goto("/request?design=cielo-floral");
      await expect(page.getByTestId("selected-portfolio-design")).toContainText("Cielo floral");
      await expect(page.getByLabel("Diseño de invitación")).toHaveCount(0);
      await page.getByLabel("Tu nombre", { exact: true }).fill("Contacto Alma");
      await page.getByRole("combobox", { name: "Canal de contacto", exact: true }).selectOption("email");
      await page.getByLabel("WhatsApp o email", { exact: true }).fill(`intake-${runId}@novi.test`);
      await page.getByRole("combobox", { name: "Plan solicitado", exact: true }).selectOption(packageId!);
      await page.getByLabel("Música", { exact: true }).check();
      await page.getByLabel("Galería de fotos", { exact: true }).check();
      await page.getByLabel("Acepto que Novi me contacte sobre esta solicitud.").check();
      await page.getByRole("button", { name: "Continuar con los datos", exact: true }).click();
      await expect(page).toHaveURL(/\/request\/start\/[a-f0-9]{64}$/);
      const resumePath = new URL(page.url()).pathname;
      await page.locator("#xvDisplayName").fill("Alma");
      await page.locator("#xvDate").fill("2027-08-15");
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.getByText("2 de 5")).toBeVisible();
      await page.reload();
      await expect(page.getByText("2 de 5")).toBeVisible();
      await page.getByRole("radio", { name: "No", exact: true }).check();
      await page.locator("#receptionVenue").fill("Salón de prueba");
      await page.locator("#receptionAddress").fill("Calle de prueba");
      await page.locator("#receptionTime").fill("18:00");
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.locator("#xvMusicInfo")).toHaveCount(0);
      await expect(page.locator("#xvRsvpPhone")).toHaveCount(0);
      await page.locator("#xvWelcome").fill("Te esperamos para celebrar.");
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.locator("#photo-role")).toHaveCount(0);
      await page.locator("#production-photo").setInputFiles({ name: "principal.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cLp8AAAAASUVORK5CYII=", "base64") });
      await page.locator("#photo-description").fill("Foto principal de Alma");
      await page.getByLabel("Autorizo su uso en la invitación.").check();
      await page.getByRole("button", { name: "Subir foto", exact: true }).click();
      await expect(page.getByText("principal.png · Principal")).toBeVisible();
      const draftRow = await service.from("service_requests").select("id").eq("contact_value", `intake-${runId}@novi.test`).single();
      requestId = draftRow.data!.id;
      const draftAsset = await service.from("request_intake_assets").select("storage_path").eq("request_id", requestId).single();
      const anon = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
      expect((await anon.storage.from("project-assets").download(draftAsset.data!.storage_path)).error).not.toBeNull();

      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await page.screenshot({ path: testInfo.outputPath(`request-review-${width}.png`), fullPage: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      await page.getByRole("button", { name: "Enviar solicitud", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Recibimos tu solicitud" })).toBeVisible();
      const request = await service.from("service_requests").select("id,project_id,requested_addons,requested_package_id").eq("contact_value", `intake-${runId}@novi.test`).single();
      expect(request.error).toBeNull(); requestId = request.data!.id;
      expect(request.data!.project_id).toBeNull(); expect(request.data!.requested_addons).toEqual(["music", "photo-gallery"]);
      await service.from("service_requests").update({ status: "qualified" }).eq("id", requestId);
      await page.goto("/login");
      await page.getByLabel(/Correo|Email/i).fill(env.TEST_ADMIN_EMAIL);
      await page.getByLabel(/Contraseña/i).fill(env.TEST_ADMIN_PASSWORD);
      await page.getByRole("button", { name: /Entrar|Iniciar sesión/i }).click();
      await expect(page).toHaveURL(/\/admin/);
      await page.goto(`/admin/requests/${requestId}`);
      await expect(page.getByRole("heading", { name: "Información para producción" })).toBeVisible();
      await expect(page.getByText("Te esperamos para celebrar.", { exact: true })).toBeVisible();
      await page.getByLabel("Música", { exact: true }).check();
      await page.getByLabel("Precio acordado (COP, opcional)").fill("123000");
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await page.screenshot({ path: testInfo.outputPath(`admin-confirmation-${width}.png`), fullPage: true });
      await page.getByRole("button", { name: "Confirmar pedido", exact: true }).click();
      await expect(page.getByRole("link", { name: "Abrir proyecto", exact: true }).first()).toBeVisible();
      const confirmed = await service.from("service_requests").select("project_id").eq("id", requestId).single();
      projectId = confirmed.data!.project_id;
      expect((await service.from("project_entitlement_grants").select("entitlement").eq("project_id", projectId!)).data).toEqual([{ entitlement: "music" }]);
      await page.goto(resumePath);
      await expect(page).toHaveURL(/\/start\/[a-f0-9]{64}$/);
      await expect(page.getByText("Te esperamos para celebrar.", { exact: true })).toBeVisible();
      await expect(page.getByText("Servicios incluidos: Música")).toBeVisible();
      await page.getByRole("button", { name: "Editar", exact: true }).nth(2).click();
      await expect(page.locator("#xvMusicInfo")).toBeVisible();
      await page.locator("#xvMusicInfo").fill("Canción contratada");
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.locator("#photo-role")).toHaveCount(0);
      await expect(page.getByText("principal.png · Principal")).toBeVisible();
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await page.getByRole("button", { name: "Finalizar", exact: true }).click();
      await expect(page.getByRole("heading", { name: /Información recibida|Brief recibido/ })).toBeVisible();
      expect((await service.from("events").select("status").eq("project_id", projectId!).single()).data!.status).not.toBe("published");
      expect(errors).toEqual([]);
    } finally {
      if (!requestId) requestId = (await service.from("service_requests").select("id").eq("contact_value", `intake-${runId}@novi.test`).maybeSingle()).data?.id;
      if (requestId) {
        const draftAssets = await service.from("request_intake_assets").select("storage_path").eq("request_id", requestId);
        if (draftAssets.data?.length) await service.storage.from("project-assets").remove(draftAssets.data.map((a) => a.storage_path));
        await service.from("request_intake_assets").delete().eq("request_id", requestId);
        await service.from("request_intakes").delete().eq("request_id", requestId);
        projectId ??= (await service.from("service_requests").select("project_id").eq("id", requestId).single()).data?.project_id;
        await service.from("service_requests").delete().eq("id", requestId);
      }
      if (projectId) {
        const project = await service.from("projects").select("order_id,customer_id").eq("id", projectId).single();
        const assets = await service.from("project_assets").select("storage_path").eq("project_id", projectId);
        if (assets.data?.length) await service.storage.from("project-assets").remove(assets.data.map((a) => a.storage_path));
        await service.from("project_assets").delete().eq("project_id", projectId);
        await service.from("events").delete().eq("project_id", projectId);
        await service.from("project_onboarding_access").delete().eq("project_id", projectId);
        await service.from("project_activity").delete().eq("project_id", projectId);
        await service.from("projects").delete().eq("id", projectId);
        await service.from("orders").delete().eq("id", project.data!.order_id);
        await service.from("customers").delete().eq("id", project.data!.customer_id);
      }
      if (packageId) await service.from("packages").delete().eq("id", packageId);
    }
  });
}
