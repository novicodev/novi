import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { hashOnboardingToken } from "../src/lib/onboarding/access";
import { loginAsAdmin } from "./helpers/auth";
test.use({ channel: "chromium" });

for (const width of [390, 1440]) {
  test(`administrative scope and paid activation at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const nonce = crypto.randomUUID();
    const token = nonce.replaceAll("-", "").repeat(2);
    const request = await service.from("service_requests").insert({ public_ref: `sol-${token.slice(0,12)}`,
      idempotency_hash: hashOnboardingToken(token), contact_name: "Contacto de prueba", contact_channel: "email",
      contact_value: `${nonce}@novi.test`, event_type: "xv", status: "qualified", consent_at: new Date().toISOString(),
      source: "e2e", catalog_design_id: "cielo-floral", requested_addons: ["music","animated-envelope"] }).select("id").single();
    expect(request.error).toBeNull();
    const staging = await service.from("request_intakes").insert({ request_id: request.data!.id,
      token_hash: hashOnboardingToken(token), status: "submitted", form_answers: { type: "xv", xvDisplayName: "Alma" } });
    expect(staging.error).toBeNull();
    await page.goto(`/request/start/${token}`);
    await expect(page.getByText(/confirmación|revis/).first()).toBeVisible();
    await expect(page.getByTestId("private-wizard")).toHaveCount(0);
    await loginAsAdmin(page);
    await page.goto(`/admin/requests/${request.data!.id}`);
    await page.getByLabel("Nombre del evento", { exact: true }).fill("XV Alma");
    await page.getByLabel("Destino de entrega").selectOption("astro");
    await expect(page.getByRole("checkbox", { name: /Música/ })).toBeChecked();
    await page.getByRole("checkbox", { name: /Sobre animado/ }).uncheck();
    await page.getByRole("button", { name: "Ajustar precio", exact: true }).click();
    await page.getByLabel("Precio acordado (COP)").fill("100000");
    await page.getByLabel("Motivo del ajuste").fill("Precio acordado de prueba");
    await page.getByRole("radio", { name: "Personalizado", exact: true }).check();
    await page.getByLabel("Monto para iniciar (COP)").fill("40000");
    await page.screenshot({ path: testInfo.outputPath(`admin-scope-${width}.png`), fullPage: true });
    await page.getByRole("button", { name: "Confirmar pedido", exact: true }).click();
    await expect(page.getByRole("link", { name: "Abrir pedido", exact: true }).first()).toBeVisible();
    const converted = await service.from("service_requests").select("project_id").eq("id",request.data!.id).single();
    const projectId = converted.data!.project_id;
    expect((await service.from("project_entitlement_grants").select("entitlement").eq("project_id",projectId)).data).toEqual([]);
    expect((await service.from("project_onboarding_access").select("id").eq("project_id",projectId)).data).toEqual([]);
    await page.goto(`/admin/projects/${projectId}?tab=datos`);
    await expect(page.getByRole("button", { name: "Habilitar formulario", exact: true })).toBeDisabled();
    const payment = await service.from("project_payments").insert({ project_id: projectId, amount: 40000,
      payment_type: "deposit", method: "other", status: "confirmed", paid_at: new Date().toISOString(),
      source: "gateway", provider: "local-fixture", external_id: nonce });
    expect(payment.error).toBeNull();
    await page.reload();
    await page.getByRole("button", { name: "Habilitar formulario", exact: true }).click();
    // The client already holds this link from the request, so activation keeps it instead of issuing another.
    await expect(page.getByRole("status").filter({ hasText: "Acceso actualizado." })).toBeVisible();
    expect((await service.from("project_entitlement_grants").select("entitlement").eq("project_id",projectId)).data).toEqual([{ entitlement: "music" }]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    await page.screenshot({ path: testInfo.outputPath(`admin-activation-${width}.png`), fullPage: true });
    await page.goto(`/request/start/${token}`);
    await expect(page).toHaveURL(new RegExp(`/start/${token}$`));
    await expect(page.locator("#xvDisplayName")).toHaveValue("Alma");
    const refunded = await service.from("project_payments").update({ status: "refunded" }).eq("project_id",projectId);
    expect(refunded.error).toBeNull();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Enlace no disponible" })).toBeVisible();
  });
}
