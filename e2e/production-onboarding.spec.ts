import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { syntheticAstroOrder as buildOrderSnapshot } from "../tests/helpers/commercial-fixtures";
import { hashOnboardingToken } from "../src/lib/onboarding/access";
test.use({ channel: "chromium" });

for (const width of [390, 1440]) {
  test(`catalog intake completes in six steps at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const runId = crypto.randomUUID();
    const token = runId.replaceAll("-", "").repeat(2);
    let requestId: string | undefined;
    let projectId: string | undefined;
    let customerId: string | undefined;
    let orderId: string | undefined;
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    try {
      const request = await service.from("service_requests").insert({ public_ref: `sol-${runId.replaceAll("-", "").slice(0, 12)}`, idempotency_hash: hashOnboardingToken(token), contact_name: "Ana", contact_channel: "email", contact_value: `production-${runId}@novi.test`, event_type: "xv", status: "qualified", consent_at: new Date().toISOString(), source: "e2e", catalog_design_id: "rosa-ceremonial" }).select("id,updated_at").single();
      expect(request.error).toBeNull(); requestId = request.data!.id;
      const users = await service.auth.admin.listUsers({ perPage: 1000 });
      const admin = users.data.users.find((user) => user.email === env.TEST_ADMIN_EMAIL);
      expect(admin).toBeTruthy();
      const result = await service.rpc("confirm_base_invitation_request", { p_request_id: requestId,
        p_event_name: "XV Ana", p_catalog_design_id: "rosa-ceremonial", p_total: 100000, p_deposit: 40000,
        p_confirmed_addons: width === 1440 ? ["music", "photo-gallery", "novi-rsvp", "animated-envelope"] : [],
        p_commercial_snapshot: buildOrderSnapshot({ eventName: "XV Ana", catalogDesignId: "rosa-ceremonial",
          confirmedAddonIds: width === 1440 ? ["music", "photo-gallery", "novi-rsvp", "animated-envelope"] : [],
          agreedTotal: 100000, adjustmentReason: "Precio acordado para fixture de onboarding", paymentMode: "custom", customDeposit: 40000 }),
        p_expected_updated_at: request.data!.updated_at, p_actor_user_id: admin!.id });
      expect(result.error).toBeNull(); projectId = result.data.project_id;
      const project = await service.from("projects").select("order_id, customer_id").eq("id", projectId!).single();
      orderId = project.data!.order_id; customerId = project.data!.customer_id;
      const payment = await service.from("project_payments").insert({ project_id: projectId, amount: 40000,
        payment_type: "deposit", method: "other", status: "confirmed", paid_at: new Date().toISOString(),
        source: "gateway", provider: "local-fixture", external_id: runId });
      expect(payment.error).toBeNull();
      const order = await service.from("orders").select("updated_at").eq("id", orderId!).single();
      const activation = await service.rpc("activate_paid_onboarding", { p_project_id: projectId,
        p_expected_updated_at: order.data!.updated_at, p_token_hash: hashOnboardingToken(token), p_actor_user_id: admin!.id });
      expect(activation.error).toBeNull();
      await page.goto(`/start/${token}`);
      await expect(page.getByTestId("selected-catalog-design")).toContainText("Rosa floral");
      await expect(page.getByText("1 de 6")).toBeVisible();
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.getByText("Campo obligatorio").first()).toBeVisible();
      await page.locator("#xvDisplayName").fill("Ana");
      await page.locator("#xvDate").fill("2026-12-12");
      await expect(page.getByText("Campo obligatorio")).toHaveCount(0);
      await page.screenshot({ path: testInfo.outputPath(`datos-${width}.png`), fullPage: true });
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.getByText("2 de 6")).toBeVisible();
      await page.reload();
      await expect(page.getByText("2 de 6")).toBeVisible();
      await page.getByRole("radio", { name: "Sí", exact: true }).check();
      await page.locator("#ceremonyVenue").fill("Capilla");
      await page.locator("#ceremonyAddress").fill("Calle 2");
      await page.locator("#ceremonyTime").fill("16:00");
      await page.locator("#ceremonyMapsUrl").fill("https://maps.google.com/?q=capilla");
      await page.locator("#receptionVenue").fill("Salón");
      await page.locator("#receptionAddress").fill("Calle 1");
      await page.locator("#receptionTime").fill("18:00");
      await page.locator("#receptionMapsUrl").fill("Salón de prueba https://maps.app.goo.gl/Sintetico1");
      await page.locator("#receptionMapsUrl").blur();
      await expect(page.locator("#receptionMapsUrl")).toHaveValue("https://maps.app.goo.gl/Sintetico1");
      await page.screenshot({ path: testInfo.outputPath(`celebracion-${width}.png`), fullPage: true });
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.getByText("3 de 6")).toBeVisible();
      await expect(page.getByText(/Dirección creativa|Sensaciones|Tipografía/)).toHaveCount(0);
      await page.locator("#xvHosts").fill("Marta y Juan");
      await page.locator("#xvWelcome").fill("Te esperamos para celebrar.");
      await expect(page.locator("#xvMusicInfo")).toHaveCount(width === 1440 ? 1 : 0);
      if (width === 1440) await page.locator("#xvMusicInfo").fill("Una canción de prueba");
      // Going back or reloading never loses what is not saved yet.
      await page.getByRole("button", { name: "Volver", exact: true }).click();
      await expect(page.locator("#receptionVenue")).toHaveValue("Salón");
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.locator("#xvHosts")).toHaveValue("Marta y Juan");
      await page.reload();
      await expect(page.locator("#xvWelcome")).toHaveValue("Te esperamos para celebrar.");
      await expect(page.getByText("Recuperamos lo que alcanzaste a escribir la última vez.")).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath(`mensaje-${width}.png`), fullPage: true });
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.getByText("4 de 6")).toBeVisible();
      await expect(page.locator("#xvRsvpDeadline")).toHaveCount(1);
      await page.getByRole("radiogroup", { name: /colores reservados/ }).getByRole("radio", { name: "Sí", exact: true }).check();
      await page.getByRole("button", { name: "Blanco", exact: true }).click();
      await page.getByRole("button", { name: "Dorado", exact: true }).click();
      if (width === 390) {
        // A missing answer takes the client to it.
        await page.getByRole("button", { name: "Continuar", exact: true }).click();
        await expect(page.locator("#xvRsvpPhone")).toBeFocused();
        await expect(page.locator("#xvRsvpPhone")).toBeInViewport();
        await page.screenshot({ path: testInfo.outputPath(`falta-${width}.png`) });
        await page.locator("#xvRsvpPhone").fill("300 123 4567");
        await page.locator("#xvRsvpPhone").blur();
        await expect(page.locator("#xvRsvpPhone")).toHaveValue("+57 300 123 4567");
      }
      await page.screenshot({ path: testInfo.outputPath(`invitados-${width}.png`), fullPage: true });
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.getByText("5 de 6")).toBeVisible();
      await expect(page.getByTestId("gallery-photos")).toHaveCount(width === 1440 ? 1 : 0);
      if (width === 1440) {
        await page.getByLabel("Autorizo el uso de mis fotos en la invitación.").check();
        await page.locator("#gallery-photo").setInputFiles({ name: "gallery-fixture.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cLp8AAAAASUVORK5CYII=", "base64") });
        await expect(page.getByRole("button", { name: "Eliminar foto 1 de la galería" })).toBeVisible();
      }
      if (width === 1440) {
        const creative = await service.from("project_assets").select("id,storage_path").eq("project_id", projectId!).eq("asset_intent", "gallery").single();
        expect(creative.error).toBeNull();
        const receiptPath = `${projectId}/payment-receipts/${runId}.png`;
        const receiptBytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cLp8AAAAASUVORK5CYII=", "base64");
        expect((await service.storage.from("project-assets").upload(receiptPath, receiptBytes, { contentType: "image/png" })).error).toBeNull();
        const receipt = await service.from("project_assets").insert({ project_id: projectId, storage_path: receiptPath, filename: "private-receipt.png", mime_type: "image/png", byte_size: receiptBytes.length, purpose: "payment_receipt" }).select("id").single();
        expect(receipt.error).toBeNull();
        expect((await service.from("project_payments").update({ receipt_asset_id: receipt.data!.id }).eq("project_id", projectId!)).error).toBeNull();
        await expect(page.getByText("private-receipt.png")).toHaveCount(0);
        // Tamper with a genuine tokenized delete request; no test-only route or financial UI.
        let tampered = false;
        await page.route("**/*", async (route) => {
          const request = route.request();
          const body = request.postData();
          if (!tampered && request.headers()["next-action"] && body?.includes(creative.data!.id)) {
            tampered = true;
            await route.continue({ postData: body.replace(creative.data!.id, receipt.data!.id) });
          } else await route.continue();
        });
        await page.getByRole("button", { name: "Eliminar foto 1 de la galería" }).click();
        await expect(page.getByText("No pudimos eliminar la foto.", { exact: false })).toBeVisible();
        expect(tampered).toBe(true);
        const retained = await service.storage.from("project-assets").download(receiptPath);
        expect(retained.error).toBeNull();
        expect(Buffer.from(await retained.data!.arrayBuffer())).toEqual(receiptBytes);
        expect((await service.from("project_assets").select("id").eq("id", receipt.data!.id).single()).data?.id).toBe(receipt.data!.id);
        expect((await service.from("project_payments").select("receipt_asset_id").eq("project_id", projectId!).single()).data?.receipt_asset_id).toBe(receipt.data!.id);
        await page.getByRole("button", { name: "Eliminar foto 1 de la galería" }).click();
        await expect(page.getByRole("img", { name: "gallery-fixture.png" })).toHaveCount(0);
        expect((await service.storage.from("project-assets").download(creative.data!.storage_path)).error).not.toBeNull();
        expect((await service.from("project_assets").select("id").eq("id", creative.data!.id).maybeSingle()).data).toBeNull();
      }
      await page.screenshot({ path: testInfo.outputPath(`fotos-${width}.png`), fullPage: true });
      await page.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(page.getByText("6 de 6")).toBeVisible();
      await expect(page.getByTestId("private-review-screen")).toContainText("Capilla");
      await expect(page.getByTestId("private-review-screen")).toContainText("Salón");
      await expect(page.getByTestId("private-review-screen")).toContainText("Te esperamos para celebrar.");
      await expect(page.getByTestId("private-review-screen")).toContainText("Blanco, Dorado");
      await expect(page.getByTestId("private-review-screen")).toContainText("6:00 p. m.");
      // One correction goes straight back to the review.
      await page.getByRole("button", { name: "Editar datos", exact: true }).click();
      await page.locator("#xvDisplayName").fill("Ana María");
      await page.getByRole("button", { name: "Guardar cambios", exact: true }).click();
      await expect(page.getByTestId("private-review-screen")).toContainText("Ana María");
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      await expect(page.getByTestId("complete-onboarding")).toBeEnabled();
      await page.screenshot({ path: testInfo.outputPath(`revision-${width}.png`), fullPage: true });
      await page.getByTestId("complete-onboarding").click();
      await expect(page.getByRole("heading", { name: /Información recibida|Brief recibido/ })).toBeVisible();
      const saved = await service.from("events").select("form_answers").eq("project_id", projectId!).single();
      expect(saved.data!.form_answers).toMatchObject({ xvDisplayName: "Ana María", receptionMapsUrl: "https://maps.app.goo.gl/Sintetico1", xvReservedColors: "white|gold", ceremonyVenue: "Capilla", receptionVenue: "Salón", xvWelcome: "Te esperamos para celebrar." });
      expect(errors).toEqual([]);
    } finally {
      if (requestId) await service.from("service_requests").delete().eq("id", requestId);
      if (projectId) {
        await service.from("project_payments").delete().eq("project_id", projectId);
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
    }
  });
}
