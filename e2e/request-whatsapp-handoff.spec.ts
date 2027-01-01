import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { loginAsAdmin } from "./helpers/auth";

test.use({ channel: "chromium" });
for (const scenario of [
  { destination: "novi", family: "rosa-ceremonial", variant: "tul-floral", addons: "novi-rsvp", design: "Rosa floral", label: "Rosa floral · Tul floral", extra: "Gestión de invitados", total: 89800, deposit: 44900, formatted: "$89.800 COP", depositInput: "44.900", remainder: "34.900", grants: ["guestManagement", "noviRsvp"] },
  { destination: "astro", family: "vino-editorial", variant: "vino-tipografico", addons: "music,photo-gallery,animated-envelope", design: "Moño rosa", label: "Moño rosa · Moño de satén", extra: "Música", total: 104600, deposit: 52300, formatted: "$104.600 COP", depositInput: "52.300", remainder: "42.300", grants: ["envelopeMotion", "gallery", "music"] },
  { destination: "novi", family: "vitral", variant: "vidriera", addons: "music,photo-gallery,novi-rsvp", design: "Vitral", label: "Vitral · Vidriera", extra: "Música", total: 134600, deposit: 67300, formatted: "$134.600 COP", depositInput: "67.300", remainder: "57.300", grants: ["gallery", "guestManagement", "music", "noviRsvp"] },
  { destination: "novi", family: "noche-encantada", variant: "medianoche", addons: "music,photo-gallery,novi-rsvp", design: "Noche encantada", label: "Noche encantada · Medianoche", extra: "Música", total: 134600, deposit: 67300, formatted: "$134.600 COP", depositInput: "67.300", remainder: "57.300", grants: ["gallery", "guestManagement", "music", "noviRsvp"] },
  { destination: "novi", family: "olivo", variant: "papeleria", eventType: "boda", firstField: "#coupleNames", addons: "music,photo-gallery,novi-rsvp", design: "Olivo", label: "Olivo · Papelería", extra: "Música", total: 134600, deposit: 67300, formatted: "$134.600 COP", depositInput: "67.300", remainder: "57.300", grants: ["gallery", "guestManagement", "music", "noviRsvp"] },
  { destination: "novi", family: "azahar", variant: "tallada", eventType: "boda", firstField: "#coupleNames", addons: "music,photo-gallery,novi-rsvp", design: "Azahar", label: "Azahar · Tallada", extra: "Música", total: 134600, deposit: 67300, formatted: "$134.600 COP", depositInput: "67.300", remainder: "57.300", grants: ["gallery", "guestManagement", "music", "noviRsvp"] },
]) for (const width of [390, 1440]) {
  test(`${scenario.destination} ${scenario.family} saved quote → WhatsApp → admin order → manual payment → private onboarding at ${width}px`, async ({ page }, testInfo) => {
    test.setTimeout(90000);
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const contact = `handoff-${crypto.randomUUID()}@novi.test`;
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/request?family=${scenario.family}&variant=${scenario.variant}&addons=${scenario.addons}&eventType=${scenario.eventType ?? "xv"}&configured=1`);
    await page.getByRole("button", { name: "Rechazar", exact: true }).click();
    await page.getByLabel("Tu nombre", { exact: true }).fill("XV Handoff fixture");
    await page.getByRole("button", { name: "Email", exact: true }).click();
    await page.getByLabel("Tu email", { exact: true }).fill(contact);
    await page.locator("#request-date").fill("2030-06-15");
    await page.getByLabel("¿Qué te gustaría contarnos? (opcional)").fill("Nota que debe permanecer fuera del mensaje");
    await page.getByLabel("Acepto que Novi me contacte sobre esta solicitud.").check();
    let popupCount = 0; page.on("popup", () => popupCount++);
    await page.getByRole("button", { name: "Enviar solicitud", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Recibimos tu solicitud" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Cotización guardada" })).toContainText(scenario.formatted);
    const cta = page.getByRole("link", { name: "Continuar por WhatsApp", exact: true });
    await expect(cta).toHaveAttribute("target", "_blank");
    const url = new URL((await cta.getAttribute("href"))!);
    expect(url.hostname).toBe("wa.me");
    expect(url.pathname).toBe(`/${env.NEXT_PUBLIC_WHATSAPP_NUMBER}`);
    const message = url.searchParams.get("text")!;
    const request = await service.from("service_requests").select("id,public_ref,commercial_snapshot,project_id").eq("contact_value", contact).single();
    expect(request.error).toBeNull();
    expect(message).toContain(request.data!.public_ref);
    expect(message).toContain(scenario.label);
    expect(message).toContain(`Extras: ${scenario.extra}`);
    expect(message).toContain(scenario.formatted);
    expect(message).not.toContain(contact);
    expect(message).not.toContain("Nota que");
    expect(message).not.toContain("/start/");
    expect(request.data!.project_id).toBeNull();
    expect(request.data!.commercial_snapshot.addons.map((addon: { id: string }) => addon.id)).toEqual(scenario.addons.split(","));
    expect(popupCount).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await cta.evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: testInfo.outputPath(`success-${width}.png`), fullPage: true });
    // Inspect the href only: no message or external navigation is sent.
    await loginAsAdmin(page);
    await page.goto(`/admin/requests/${request.data!.id}`);
    await page.getByText("Notas y datos de la solicitud", { exact: true }).click();
    await expect(page.getByText("Total cotizado", { exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: "Solicitud", exact: true })).toContainText(scenario.formatted);
    await expect(page.getByRole("region", { name: "Solicitud", exact: true })).toContainText(scenario.label);
    await expect(page.getByRole("region", { name: "Solicitud", exact: true })).toContainText("landing");
    // The request is still new: confirming the order qualifies it.
    const order = page.getByRole("form", { name: "Pedido", exact: true });
    await expect(order).toContainText(scenario.design);
    await expect(order).toContainText("Se arma en Novi");
    await page.getByLabel("Nombre del evento").fill("XV Handoff");
    if (scenario.destination === "astro") {
      // The client asked for extras that Novi cannot build with this design yet.
      await page.getByRole("button", { name: "Confirmar pedido", exact: true }).click();
      await expect(page.getByRole("status").filter({ hasText: "Decide qué hacer con Música" })).toBeVisible();
      await order.getByRole("button", { name: "Armar todo a mano" }).click();
      await expect(order).toContainText("Se arma a mano");
    }
    await page.getByRole("radio", { name: /La mitad/ }).check();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`admin-${width}.png`), fullPage: true });
    await page.getByRole("button", { name: "Confirmar pedido", exact: true }).click();
    const openProject = page.getByRole("link", { name: "Abrir pedido", exact: true });
    await expect(openProject).toBeVisible();
    await expect(page.getByRole("link", { name: "Registrar pago", exact: true })).toHaveAttribute("href", /tab=pagos/);
    const projectId = (await openProject.getAttribute("href"))!.split("/").at(-1)!;
    await openProject.click();
    await page.getByRole("link", { name: "Datos y fotos", exact: true }).click();
    await expect(page.getByRole("button", { name: "Habilitar formulario", exact: true })).toBeDisabled();
    expect((await service.from("project_onboarding_access").select("id").eq("project_id", projectId)).data).toEqual([]);
    await page.getByRole("link", { name: "Pagos", exact: true }).click();
    await page.getByRole("button", { name: "Registrar pago", exact: true }).click();
    await expect(page.locator("#payment-amount")).toHaveValue(scenario.depositInput);
    await page.locator("#payment-amount").fill("10.000");
    await page.locator("#payment-receipt").setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) });
    await page.getByRole("button", { name: "Guardar pago", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Pago registrado correctamente" })).toBeVisible();
    const project = await service.from("projects").select("order_id").eq("id", projectId).single();
    const orderId = project.data!.order_id;
    const evidence = (await service.from("orders").select("commercial_snapshot").eq("id", orderId).single()).data!.commercial_snapshot;
    expect(evidence.variant).toEqual({ id: scenario.variant, name: evidence.variant.name });
    if (scenario.destination === "astro") expect(evidence.delivery).toEqual({ destination: "astro" });
    expect((await service.from("commercial_analytics_events").select("id").eq("name", "PaymentConfirmed").eq("order_id", orderId)).data).toHaveLength(1);
    expect((await service.from("commercial_analytics_events").select("id").eq("name", "OrderConverted").eq("order_id", orderId)).data).toEqual([]);
    await page.getByRole("button", { name: "Registrar pago", exact: true }).click();
    await page.locator("#payment-amount").fill(scenario.remainder);
    await page.locator("#payment-receipt").setInputFiles({ name: "receipt-second.png", mimeType: "image/png", buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) });
    await page.getByRole("button", { name: "Guardar pago", exact: true }).click();
    await expect.poll(async () => (await service.from("commercial_analytics_events").select("id").eq("name", "PaymentConfirmed").eq("order_id", orderId)).data?.length).toBe(2);
    const conversion = await service.from("commercial_analytics_events").select("payload").eq("name", "OrderConverted").eq("order_id", orderId).single();
    expect(conversion.data!.payload).toMatchObject({ conversion_value: scenario.deposit, amount_paid: scenario.deposit, order_total: scenario.total, quoted_total: scenario.total });

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`payment-${width}.png`), fullPage: true });
    expect((await service.from("project_entitlement_grants").select("entitlement").eq("project_id", projectId)).data).toEqual([]);
    expect((await service.from("project_onboarding_access").select("id").eq("project_id", projectId)).data).toEqual([]);
    await page.getByRole("link", { name: "Datos y fotos", exact: true }).click();
    await page.getByRole("button", { name: "Habilitar formulario", exact: true }).click();
    await expect(page.getByText("Enlace listo.", { exact: true })).toBeVisible();
    const privateLink = page.getByText(/^http:\/\/127\.0\.0\.1:3100\/start\//);
    await expect(privateLink).toBeVisible();
    const privatePath = (await privateLink.textContent())!;
    expect(privatePath).toContain("/start/");
    expect((await service.from("project_entitlement_grants").select("entitlement").eq("project_id", projectId)).data?.map((row) => row.entitlement).sort()).toEqual(scenario.grants);
    await page.goto(privatePath);
    await expect(page.getByTestId("selected-catalog-design")).toContainText(scenario.design);
    await expect(page.locator(scenario.firstField ?? "#xvDisplayName")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`onboarding-${width}.png`), fullPage: true });
    expect((await service.from("service_requests").select("commercial_snapshot").eq("id", request.data!.id).single()).data!.commercial_snapshot).toEqual(request.data!.commercial_snapshot);
    expect(errors).toEqual([]);
  });
}
