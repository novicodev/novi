import { hashOnboardingToken } from "../src/lib/onboarding/access";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loginAsAdmin } from "./helpers/auth";
import { loadTestEnv } from "../tests/helpers/test-env";

test.use({ channel: "chromium" });
for (const width of [390, 1440]) {
  test(`reviews requested scope, negotiates and confirms one order at ${width}px`, async ({ page }, testInfo) => {
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const request = await service.from("service_requests").insert({
      public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
      idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "XV Alma prueba", contact_channel: "email",
      contact_value: "alma@novi.test", event_type: "xv", event_date: "2027-08-15", message: "Me gustaría una invitación con gestión de invitados.",
      consent_at: new Date().toISOString(), source: "e2e", status: width === 390 ? "new" : "qualified",
      catalog_design_id: "jardin-encantado", requested_addons: ["novi-rsvp"],
    }).select("id").single();
    expect(request.error).toBeNull();
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await loginAsAdmin(page);
    await page.goto(`/admin/requests/${request.data!.id}`);
    const crm = page.getByRole("region", { name: "Solicitud", exact: true });
    const order = page.getByRole("form", { name: "Pedido", exact: true });
    const summary = page.getByRole("complementary", { name: "Resumen del pedido", exact: true });
    const confirm = page.getByRole("button", { name: "Confirmar pedido", exact: true });
    const missing = (text: string) => page.getByRole("status").filter({ hasText: text });
    const total = summary.locator("p").filter({ hasText: /^Total/ });
    await expect(order).toContainText("N°01 Jardín verde");
    await expect(order.getByRole("checkbox", { name: /Gestión de invitados/ })).toBeChecked();
    // The event is never named after the contact, and pressing the button says what is missing.
    await expect(order.getByLabel("Nombre del evento")).toHaveValue("");
    await confirm.click();
    await expect(missing("Escribe el nombre del evento.")).toBeVisible();
    await expect(order.getByLabel("Nombre del evento")).toBeFocused();
    await order.getByLabel("Nombre del evento").fill("XV Alma");
    // Without a Novi recipe it is built by hand, and an open variant is allowed.
    await expect(order).toContainText("Se arma a mano");
    await expect(missing("Escribe")).toHaveCount(0);
    await expect(total).toContainText("$89.800");
    await expect(page.getByLabel("Precio acordado")).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath(`admin-scope-${width}.png`), fullPage: true });
    await order.getByRole("checkbox", { name: /Gestión de invitados/ }).uncheck();
    await expect(total).toContainText("$59.900");
    await order.getByRole("radio", { name: /Otro valor/ }).check();
    await confirm.click();
    await expect(missing("Escribe el valor para empezar.")).toBeVisible();
    await order.getByLabel("Valor para empezar").fill("60000");
    await expect(order.getByLabel("Valor para empezar")).toHaveValue("60.000");
    await expect(order.getByRole("alert")).toContainText("no puede pasar del total, $59.900");
    await order.getByLabel("Valor para empezar").fill("20000");
    await expect(order.getByRole("alert")).toHaveCount(0);
    await expect(summary).toContainText("$39.900");
    await order.getByRole("radio", { name: /Todo/ }).check();
    await order.getByRole("checkbox", { name: /Gestión de invitados/ }).check();
    await order.getByRole("checkbox", { name: /Sobre animado/ }).check();
    await expect(total).toContainText("$109.700");
    await page.getByRole("button", { name: "Ajustar precio", exact: true }).click();
    await page.getByLabel("Precio acordado").fill("99900");
    await confirm.click();
    await expect(missing("Escribe el motivo del ajuste.")).toBeVisible();
    await expect(page.getByLabel("Motivo del ajuste")).toBeFocused();
    await page.getByLabel("Motivo del ajuste").fill("Convenio comercial");
    await order.getByRole("radio", { name: /La mitad/ }).check();
    await expect(summary).toContainText("$49.950");
    await order.getByLabel("Nombre del evento").fill("XV Alma confirmada");
    await order.getByRole("button", { name: "Cambiar", exact: true }).click();
    await order.getByLabel("Diseño del pedido").selectOption("cielo-floral");
    await page.getByText("Notas y datos de la solicitud", { exact: true }).click();
    await expect(crm).toContainText("alma@novi.test");
    await crm.getByLabel("Nota interna", { exact: true }).fill("Alcance revisado con el cliente.");
    await crm.getByRole("button", { name: "Guardar nota" }).click();
    await expect(crm.getByText("Alcance revisado con el cliente.", { exact: true })).toBeVisible();
    await expect(crm.getByLabel("Estado de la solicitud")).toHaveValue(width === 390 ? "new" : "qualified");
    // Saving a note changes the request without losing the order under review.
    await expect(page.getByLabel("Precio acordado")).toHaveValue("99.900");
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({ path: testInfo.outputPath(`admin-adjusted-${width}.png`), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await confirm.click({ clickCount: 2 });
    await expect(page.getByRole("heading", { name: "Pedido confirmado" })).toBeVisible();
    await expect(page.getByText("Sigue: registrar el pago de $49.950")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`admin-confirmed-${width}.png`), fullPage: true });
    const converted = await service.from("service_requests").select("project_id,status,requested_addons,catalog_design_id").eq("id", request.data!.id).single();
    expect(converted.data).toMatchObject({ status: "converted", requested_addons: ["novi-rsvp"], catalog_design_id: "jardin-encantado" });
    const projects = await service.from("projects").select("order_id,catalog_design_id").eq("id", converted.data!.project_id);
    expect(projects.data).toHaveLength(1);
    expect(projects.data![0].catalog_design_id).toBe("cielo-floral");
    const persisted = await service.from("orders").select("total,deposit_amount,confirmed_addons,commercial_snapshot").eq("id", projects.data![0].order_id).single();
    expect(persisted.data).toMatchObject({ total: 99900, deposit_amount: 49950, confirmed_addons: ["novi-rsvp", "animated-envelope"], commercial_snapshot: {
      basePrice: 59900, calculatedTotal: 109700, agreedTotal: 99900, adjustmentReason: "Convenio comercial", currency: "COP", design: { id: "cielo-floral" }, payment: { mode: "half", amount: 49950 },
      addons: [{ id: "animated-envelope", price: 19900 }, { id: "novi-rsvp", price: 29900 }],
    } });
    expect(errors).toEqual([]);
  });
}

test("an order without a payment to start leads to the client's private form", async ({ page }, testInfo) => {
  const env = loadTestEnv();
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const request = await service.from("service_requests").insert({
    public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
    idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "Laura Prueba", contact_channel: "whatsapp",
    contact_value: "300 555 0142", event_type: "xv", event_date: "2027-03-14", consent_at: new Date().toISOString(), source: "e2e", status: "new",
    catalog_design_id: "vitral", requested_addons: ["music", "photo-gallery"],
  }).select("id").single();
  expect(request.error).toBeNull();
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAsAdmin(page);
  await page.goto(`/admin/requests/${request.data!.id}`);
  await expect(page.getByRole("link", { name: "Escribir a Laura por WhatsApp" })).toHaveAttribute("href", "https://wa.me/573005550142");
  await page.getByLabel("Nombre del evento").fill("XV de Valentina");
  await page.getByRole("radio", { name: /Sin pago/ }).check();
  await expect(page.getByText("Quedan $104.700 por cobrar")).toBeVisible();
  const confirm = page.getByRole("button", { name: "Confirmar pedido", exact: true });
  await expect(confirm).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath("sin-pago-390.png") });
  await confirm.click();
  await page.getByRole("button", { name: "Habilitar formulario", exact: true }).click();
  const link = page.getByText(/^http:\/\/127\.0\.0\.1:3100\/start\//);
  await expect(link).toBeVisible();
  await expect(page.getByRole("link", { name: "Enviar a Laura por WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/573005550142\?text=.*start/);
  await page.screenshot({ path: testInfo.outputPath("formulario-390.png"), fullPage: true });
  const saved = await service.from("service_requests").select("status,project_id").eq("id", request.data!.id).single();
  expect(saved.data!.status).toBe("converted");
  const project = await service.from("projects").select("order_id").eq("id", saved.data!.project_id).single();
  const order = await service.from("orders").select("total,deposit_amount,confirmed_addons").eq("id", project.data!.order_id).single();
  expect(order.data).toMatchObject({ total: 104700, deposit_amount: 0, confirmed_addons: ["music", "photo-gallery"] });
  await page.goto((await link.textContent())!);
  await expect(page.getByTestId("selected-catalog-design")).toContainText("Vitral");
});
