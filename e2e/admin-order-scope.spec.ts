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
      consent_at: new Date().toISOString(), source: "e2e", status: "qualified",
      catalog_design_id: "jardin-encantado", requested_addons: ["novi-rsvp"],
    }).select("id").single();
    expect(request.error).toBeNull();
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await loginAsAdmin(page);
    await page.goto(`/admin/requests/${request.data!.id}`);
    const crm = page.getByRole("region", { name: "Solicitud", exact: true });
    const order = page.getByRole("region", { name: "Pedido", exact: true });
    const confirm = order.getByRole("button", { name: "Confirmar pedido", exact: true });
    await expect(order.getByLabel("Diseño seleccionado")).toHaveValue("jardin-encantado");
    await expect(crm).toContainText("alma@novi.test");
    await expect(crm.getByRole("combobox")).toHaveValue("qualified");
    await expect(order.getByRole("checkbox", { name: /Gestión de invitados/ })).toBeChecked();
    // Nothing is confirmed by default: the operator names the event and picks where it is produced.
    await expect(order.getByLabel("Nombre del evento")).toHaveValue("");
    await expect(confirm).toBeDisabled();
    await order.getByLabel("Nombre del evento").fill("XV Alma");
    await order.getByLabel("Destino de entrega").selectOption("astro");
    await expect(order).toContainText("$89.800");
    await expect(confirm).toBeEnabled();
    await expect(order.getByLabel("Precio acordado (COP)")).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath(`admin-scope-${width}.png`), fullPage: true });
    await order.getByRole("checkbox", { name: /Gestión de invitados/ }).uncheck();
    await expect(order).toContainText("$59.900");
    await expect(confirm).toBeEnabled(); // Base without addons is valid.
    await order.getByRole("radio", { name: "Personalizado", exact: true }).check();
    await expect(confirm).toBeDisabled();
    await order.getByLabel("Monto para iniciar (COP)").fill("60000");
    await expect(confirm).toBeDisabled();
    await order.getByLabel("Monto para iniciar (COP)").fill("20000");
    await expect(confirm).toBeEnabled();
    await order.getByLabel("Monto para iniciar (COP)").fill("-1");
    await expect(confirm).toBeDisabled();
    await order.getByRole("radio", { name: "Pago completo", exact: true }).check();
    await expect(confirm).toBeEnabled();
    await order.getByRole("checkbox", { name: /Gestión de invitados/ }).check();
    await order.getByRole("checkbox", { name: /Sobre animado/ }).check();
    await expect(order).toContainText("$109.700");
    await order.getByRole("button", { name: "Ajustar precio", exact: true }).click();
    await order.getByLabel("Precio acordado (COP)").fill("99900");
    await expect(confirm).toBeDisabled();
    await order.getByLabel("Motivo del ajuste").fill("Convenio comercial");
    await order.getByRole("radio", { name: "Anticipo 50%", exact: true }).check();
    await expect(order).toContainText("$49.950");
    await order.getByLabel("Nombre del evento").fill(" ");
    await expect(confirm).toBeDisabled();
    await order.getByLabel("Nombre del evento").fill("XV Alma confirmada");
    await order.getByLabel("Diseño seleccionado").selectOption("cielo-floral");
    await expect(confirm).toBeEnabled();
    await crm.getByLabel("Nota interna", { exact: true }).fill("Alcance revisado con el cliente.");
    await crm.getByRole("button", { name: "Guardar nota" }).click();
    await expect(crm.getByText("Alcance revisado con el cliente.", { exact: true })).toBeVisible();
    await expect(order.getByLabel("Precio acordado (COP)")).toHaveValue("99900");
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({ path: testInfo.outputPath(`admin-adjusted-${width}.png`), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await confirm.click({ clickCount: 2 });
    await expect(order.getByRole("link", { name: "Abrir pedido" })).toBeVisible();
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
