import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { hashOnboardingToken } from "../src/lib/onboarding/access";
test.use({ channel: "chromium" });

for (const width of [390, 1440]) {
  test(`catalog intake completes in five steps at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const runId = crypto.randomUUID();
    const token = runId.replaceAll("-", "").repeat(2);
    let packageId: string | undefined;
    let requestId: string | undefined;
    let projectId: string | undefined;
    let customerId: string | undefined;
    let orderId: string | undefined;
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    try {
      const pkg = await service.from("packages").insert({ slug: `production-${runId}`, name: "Prueba producción", price: 0, capabilities: ["dress_code", "gifts"] }).select("id").single();
      expect(pkg.error).toBeNull(); packageId = pkg.data!.id;
      const request = await service.from("service_requests").insert({ public_ref: `sol-${runId.replaceAll("-", "").slice(0, 12)}`, idempotency_hash: hashOnboardingToken(token), contact_name: "Ana", contact_channel: "email", contact_value: `production-${runId}@novi.test`, event_type: "xv", status: "qualified", consent_at: new Date().toISOString(), source: "e2e", catalog_design_id: "rosa-ceremonial" }).select("id").single();
      expect(request.error).toBeNull(); requestId = request.data!.id;
      const users = await service.auth.admin.listUsers({ perPage: 1000 });
      const admin = users.data.users.find((user) => user.email === env.TEST_ADMIN_EMAIL);
      expect(admin).toBeTruthy();
      const result = await service.rpc("convert_catalog_request_to_project", { p_request_id: requestId, p_package_id: packageId, p_event_name: "XV Ana", p_token_hash: hashOnboardingToken(token), p_actor_user_id: admin!.id, p_catalog_design_id: "rosa-ceremonial", p_project_grants: width === 1440 ? [{ entitlement: "music", source: "addon" }, { entitlement: "gallery", source: "addon" }, { entitlement: "noviRsvp", source: "addon" }, { entitlement: "envelopeMotion", source: "addon" }] : [] });
      expect(result.error).toBeNull(); projectId = result.data.project_id;
      const project = await service.from("projects").select("order_id, customer_id").eq("id", projectId!).single();
      orderId = project.data!.order_id; customerId = project.data!.customer_id;
      await page.goto(`/start/${token}`);
      await expect(page.getByTestId("selected-catalog-design")).toContainText("Rosa floral");
      await expect(page.getByText("1 de 5")).toBeVisible();
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.getByText("Campo obligatorio").first()).toBeVisible();
      await page.locator("#xvDisplayName").fill("Ana");
      await page.locator("#xvDate").fill("2026-12-12");
      await expect(page.getByText("Campo obligatorio")).toHaveCount(0);
      await page.screenshot({ path: testInfo.outputPath(`datos-${width}.png`), fullPage: true });
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.getByText("2 de 5")).toBeVisible();
      await page.reload();
      await expect(page.getByText("2 de 5")).toBeVisible();
      await page.getByRole("radio", { name: "Sí", exact: true }).check();
      await page.locator("#ceremonyVenue").fill("Capilla");
      await page.locator("#ceremonyAddress").fill("Calle 2");
      await page.locator("#ceremonyTime").fill("16:00");
      await page.locator("#ceremonyMapsUrl").fill("https://maps.google.com/?q=capilla");
      await page.locator("#receptionVenue").fill("Salón");
      await page.locator("#receptionAddress").fill("Calle 1");
      await page.locator("#receptionTime").fill("18:00");
      await page.locator("#receptionMapsUrl").fill("https://maps.google.com/?q=salon");
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.getByText("3 de 5")).toBeVisible();
      await expect(page.getByText(/Dirección creativa|Sensaciones|Tipografía/)).toHaveCount(0);
      await page.locator("#xvHosts").fill("Marta y Juan");
      await page.locator("#xvWelcome").fill("Te esperamos para celebrar.");
      await expect(page.locator("#xvMusicInfo")).toHaveCount(width === 1440 ? 1 : 0);
      await expect(page.locator("#xvRsvpDeadline")).toHaveCount(width === 1440 ? 1 : 0);
      if (width === 1440) await page.locator("#xvMusicInfo").fill("Una canción de prueba");
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.getByText("4 de 5")).toBeVisible();
      await expect(page.locator("#photo-role")).toHaveCount(width === 1440 ? 1 : 0);
      if (width === 1440) {
        await page.locator("#photo-role").selectOption("gallery");
        await page.locator("#production-photo").setInputFiles({ name: "gallery-fixture.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cLp8AAAAASUVORK5CYII=", "base64") });
        await page.locator("#photo-description").fill("Imagen de prueba para galería");
        await page.getByLabel("Autorizo su uso en la invitación.").check();
        await page.getByRole("button", { name: "Subir foto", exact: true }).click();
        await expect(page.getByText("gallery-fixture.png · Galería")).toBeVisible();
      }
      await page.screenshot({ path: testInfo.outputPath(`fotos-${width}.png`), fullPage: true });
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.getByText("5 de 5")).toBeVisible();
      await expect(page.getByTestId("private-review-screen")).toContainText("Capilla");
      await expect(page.getByTestId("private-review-screen")).toContainText("Salón");
      await expect(page.getByTestId("private-review-screen")).toContainText("Te esperamos para celebrar.");
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      await expect(page.getByTestId("complete-onboarding")).toBeEnabled();
      await page.screenshot({ path: testInfo.outputPath(`revision-${width}.png`), fullPage: true });
      await page.getByTestId("complete-onboarding").click();
      await expect(page.getByRole("heading", { name: /Información recibida|Brief recibido/ })).toBeVisible();
      const saved = await service.from("events").select("form_answers").eq("project_id", projectId!).single();
      expect(saved.data!.form_answers).toMatchObject({ xvDisplayName: "Ana", ceremonyVenue: "Capilla", receptionVenue: "Salón", xvWelcome: "Te esperamos para celebrar." });
      expect(errors).toEqual([]);
    } finally {
      if (requestId) await service.from("service_requests").delete().eq("id", requestId);
      if (projectId) {
        const assets = await service.from("project_assets").select("storage_path").eq("project_id", projectId);
        const paths = (assets.data ?? []).map((asset) => asset.storage_path);
        if (paths.length) await service.storage.from("project-assets").remove(paths);
        await service.from("project_onboarding_access").delete().eq("project_id", projectId);
        await service.from("events").delete().eq("project_id", projectId);
        await service.from("project_activity").delete().eq("project_id", projectId);
        await service.from("projects").delete().eq("id", projectId);
      }
      if (orderId) await service.from("orders").delete().eq("id", orderId);
      if (customerId) await service.from("customers").delete().eq("id", customerId);
      if (packageId) await service.from("packages").delete().eq("id", packageId);
    }
  });
}
