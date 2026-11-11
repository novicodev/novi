import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loginAsAdmin } from "./helpers/auth";
import { loadTestEnv } from "../tests/helpers/test-env";

test.use({ channel: "chromium" });
test("campaign → configuration → persisted Lead → explicit WhatsApp", async ({ page, context }, testInfo) => {
  const env = loadTestEnv();
  const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const campaign = `campaign-${crypto.randomUUID()}`;
  const contact = `analytics-${crypto.randomUUID()}@novi.test`;
  const events: unknown[] = [];
  await context.addCookies([{ name: "novi_ads_consent", value: "granted", url: env.BASE_URL }]);
  await page.addInitScript(() => {
    const w = window as unknown as { __pixelCalls: unknown[][]; fbq: (...args: unknown[]) => void };
    w.__pixelCalls = [];
    w.fbq = (...args) => { w.__pixelCalls.push(args); };
  });
  page.on("request", (request) => {
    if (request.url().endsWith("/api/analytics")) events.push(request.postDataJSON());
  });
  await page.goto(`/invitaciones/rosa-ceremonial/configurar?variant=tul-floral&eventType=xv&utm_campaign=${campaign}&utm_source=meta`);
  await page.getByRole("checkbox", { name: "Añadir gestión de invitados", exact: true }).check();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Tu nombre", { exact: true }).fill("Analytics journey fixture");
  await page.getByRole("button", { name: "Email", exact: true }).click();
  await page.getByLabel("Tu email", { exact: true }).fill(contact);
  await page.getByLabel("Acepto que Novi me contacte sobre esta solicitud.").check();
  await page.getByRole("button", { name: "Enviar solicitud", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Recibimos tu solicitud" })).toBeVisible();
  const saved = await db.from("service_requests").select("id,attribution,analytics_lead_id").eq("contact_value", contact).single();
  expect(saved.error).toBeNull();
  expect(saved.data!.attribution).toEqual({ utm_campaign: campaign, utm_source: "meta" });
  const leads = await db.from("commercial_analytics_events").select("id").eq("name", "SubmitRequest").eq("request_id", saved.data!.id);
  expect(leads.data).toHaveLength(1);
  expect((await db.from("commercial_analytics_events").select("id").eq("name", "WhatsAppClick").eq("request_id", saved.data!.id)).data).toEqual([]);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __pixelCalls: unknown[][] }).__pixelCalls.filter((call) => call[1] === "Lead"))).toEqual([["track", "Lead", {}, { eventID: saved.data!.analytics_lead_id }]]);
  // Prevent navigation to WhatsApp, while allowing the real React click handler.
  await page.getByRole("link", { name: "Continuar por WhatsApp", exact: true }).evaluate((link) => link.addEventListener("click", (event) => event.preventDefault()));
  await page.getByRole("link", { name: "Continuar por WhatsApp", exact: true }).click();
  await expect.poll(async () => (await db.from("commercial_analytics_events").select("id").eq("name", "WhatsAppClick").eq("request_id", saved.data!.id)).data?.length).toBe(1);
  expect(JSON.stringify(events)).not.toContain(contact);
  expect(events).toEqual(expect.arrayContaining([expect.objectContaining({ name: "StartConfiguration" }), expect.objectContaining({ name: "AddonSelected" }), expect.objectContaining({ name: "WhatsAppClick" })]));
  expect(await page.evaluate(() => (window as unknown as { __pixelCalls: unknown[][] }).__pixelCalls.flat())).not.toContain("Purchase");
  await loginAsAdmin(page);
  await page.goto(`/admin/requests/${saved.data!.id}`);
  await expect(page.getByText(campaign, { exact: true })).toBeVisible();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`admin-attribution-${width}.png`), fullPage: true });
  }
});
