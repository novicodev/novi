import { seedHistoricalClosure } from "../tests/helpers/historical-closure";
import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { historicalOrder as buildOrderSnapshot } from "../tests/helpers/commercial-fixtures";
import { hashOnboardingToken } from "../src/lib/onboarding/access";
import { loginAsAdmin } from "./helpers/auth";

test.use({ channel: "chromium" });
for (const mode of ["ceremony", "reception", "both"] as const) {
  test(`First Communion capture through publication: ${mode}`, async ({ page, context }, testInfo) => {
    await page.setViewportSize({ width: mode === "both" ? 1440 : 390, height: 900 });
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const admin = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    const signed = await admin.auth.signInWithPassword({ email: env.TEST_ADMIN_EMAIL, password: env.TEST_ADMIN_PASSWORD });
    expect(signed.error).toBeNull();
    const actor = signed.data.user!.id;
    const token = crypto.randomUUID().replaceAll("-", "").repeat(2);
    const request = await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0,12)}`, idempotency_hash: hashOnboardingToken(token), contact_name: "Comunión sintética", contact_channel: "email", contact_value: "communion@novi.test", event_type: "first-communion", status: "qualified", consent_at: new Date().toISOString(), source: "e2e", catalog_design_id: "luz-de-gracia" }).select("id,updated_at").single();
    expect(request.error).toBeNull();
    const snapshot = { ...buildOrderSnapshot({ eventName: "Primera Comunión de Ana", catalogDesignId: "luz-de-gracia", confirmedAddonIds: [], paymentMode: "full" }), variant: { id: "arco-eucaristico" } };
    const confirmed = await seedHistoricalClosure(service, { requestId: request.data!.id, eventName: "Primera Comunión de Ana", design: "luz-de-gracia",
      total: snapshot.agreedTotal, deposit: snapshot.payment.amount, addons: [], snapshot, actorId: actor, expectedUpdatedAt: request.data!.updated_at });
    expect(confirmed.error).toBeNull();
    const projectId = confirmed.data.project_id;
    expect((await service.from("project_payments").insert({ project_id: projectId, amount: snapshot.agreedTotal, payment_type: "deposit", method: "other", status: "confirmed", paid_at: new Date().toISOString(), source: "gateway", provider: "local-fixture", external_id: crypto.randomUUID() })).error).toBeNull();
    const project = (await service.from("projects").select("slug,order_id").eq("id", projectId).single()).data!;
    const order = (await service.from("orders").select("updated_at").eq("id", project.order_id).single()).data!;
    expect((await service.rpc("activate_paid_onboarding", { p_project_id: projectId, p_expected_updated_at: order.updated_at, p_token_hash: hashOnboardingToken(token), p_actor_user_id: actor })).error).toBeNull();
    await page.goto(`/start/${token}`);
    await page.locator("#celebrant").focus();
    await expect(page.locator("#celebrant")).toBeFocused();
    await page.keyboard.type("Ana");
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByText("2 de 4")).toBeVisible();
    await page.reload();
    const labels = { both: "Ceremonia y recepción", ceremony: "Solo ceremonia", reception: "Solo recepción" };
    await page.getByRole("radio", { name: labels[mode], exact: true }).check();
    for (const kind of ["ceremony", "reception"]) {
      if ((mode === "ceremony" && kind === "reception") || (mode === "reception" && kind === "ceremony")) {
        await expect(page.locator(`#${kind}Venue`)).toHaveCount(0); continue;
      }
      await page.locator(`#${kind}Date`).fill("2030-06-01");
      await page.locator(`#${kind}Time`).fill(kind === "ceremony" ? "10:00" : "12:00");
      await page.locator(`#${kind}Venue`).fill(kind === "ceremony" ? "Iglesia sintética" : "Salón sintético");
      await page.locator(`#${kind}Address`).fill("Dirección sintética");
    }
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await page.locator("#rsvpPhone").fill("+57 300 123 4567");
    await page.locator("#parents").fill("Marta y Juan");
    await page.locator("#message").fill("Te esperamos con alegría.");
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByText("4 de 4")).toBeVisible();
    await expect(page.getByTestId("production-assets")).toHaveCount(0);
    await expect(page.getByTestId("private-review-screen")).toContainText("Ana");
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    await page.screenshot({ path: testInfo.outputPath(`communion-${mode}.png`), fullPage: true });
    await page.getByTestId("complete-onboarding").click();
    await expect(page.getByRole("heading", { name: "Información recibida" })).toBeVisible();
    await loginAsAdmin(page);
    await page.goto(`/admin/projects/${projectId}?tab=diseno`);
    await page.getByRole("checkbox", { name: "Confirmo que Arco eucarístico es la variante acordada del pedido." }).check();
    await page.getByRole("button", { name: "Confirmar diseño y guardar" }).click();
    await expect(page.getByText("Ajustes guardados. Genera y revisa la invitación antes de aprobarla.")).toBeVisible();
    await page.getByRole("button", { name: "Generar configuración" }).click();
    await expect(page.getByRole("button", { name: "Aprobar esta configuración" })).toBeVisible();
    const preview = await context.newPage();
    await preview.goto(await page.getByRole("link", { name: "Previsualizar configuración" }).getAttribute("href") as string);
    await expect(preview.locator('[data-release="luz-de-gracia@1"]')).toBeVisible();
    await preview.close();
    await page.getByRole("button", { name: "Aprobar esta configuración" }).click();
    await page.getByRole("button", { name: "Publicar configuración aprobada" }).click();
    await expect(page.getByText("La configuración aprobada quedó publicada.", { exact: true })).toBeVisible({ timeout: 15000 });
    const event = (await service.from("events").select("slug,published_runtime,form_answers").eq("project_id", projectId).single()).data!;
    expect(event.published_runtime.publicFacts.event.type).toBe("first-communion");
    expect(event.published_runtime.capabilities.whatsappRsvp.payload.phone).toBe("573001234567");
    expect(event.published_runtime.content.moments).toHaveLength(mode === "both" ? 2 : 1);
    const publicPage = await context.newPage();
    await publicPage.goto(`/${event.slug}`);
    await expect(publicPage.locator('[data-release="luz-de-gracia@1"]')).toBeVisible();
    await publicPage.close();
  });
}
