import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { expect, test, type Page } from "@playwright/test";
import path from "node:path";
const panel = (page: Page) => page.getByRole("complementary", { name: "¿Nos permites medir nuestros anuncios?" });
async function mockMeta(page: Page) {
  const calls: string[] = [];
  page.on("request", (request) => { if (request.url().includes("facebook")) calls.push(request.url()); });
  await page.route("https://connect.facebook.net/**", (route) => route.fulfill({ contentType: "application/javascript", body: "window.__metaCalls = []; window.fbq.callMethod = (...args) => window.__metaCalls.push(args); window.fbq.queue.forEach(args => window.fbq.callMethod(...args)); window.fbq.queue = [];" }));
  return calls;
}
test("new visitor refuses, persists across routes and reload, then accepts and revokes from footer", async ({ page, context }) => {
  const calls = await mockMeta(page); const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/"); await expect(panel(page)).toBeVisible(); expect(calls).toEqual([]);
  await panel(page).getByRole("button", { name: "Rechazar", exact: true }).click();
  await expect(panel(page)).toBeHidden();
  await page.goto("/invitaciones"); await expect(page.getByRole("button", { name: "Preferencias de privacidad" })).toBeVisible();
  await expect(panel(page)).toBeHidden(); await page.reload(); await expect(panel(page)).toBeHidden(); expect(calls).toEqual([]);
  await page.getByRole("button", { name: "Preferencias de privacidad" }).click();
  await expect(panel(page).getByRole("heading")).toBeFocused();
  await panel(page).getByRole("button", { name: "Aceptar", exact: true }).click(); await expect(panel(page)).toBeHidden();
  await expect.poll(() => calls.length).toBe(1);
  await page.reload(); await expect(panel(page)).toBeHidden();
  await expect.poll(() => calls.length).toBe(2);
  await context.addCookies([{ name: "_fbp", value: "fb.1.1700000000000.123", url: "http://127.0.0.1:3100" }]);
  await page.getByRole("button", { name: "Preferencias de privacidad" }).click();
  await panel(page).getByRole("button", { name: "Rechazar", exact: true }).click(); await expect(panel(page)).toBeHidden();
  expect((await context.cookies()).some((cookie) => cookie.name === "_fbp")).toBe(false);
  await page.reload(); await expect(panel(page)).toBeHidden(); expect(calls).toHaveLength(2); expect(errors).toEqual([]);
});
test("failed persistence keeps measurement disabled and exposes a recoverable error", async ({ page }) => {
  const calls = await mockMeta(page);
  await page.goto("/"); await expect(panel(page)).toBeVisible();
  await page.route("**/api/privacy", (route) => route.request().method() === "POST" ? route.fulfill({ status: 503, contentType: "application/json", body: '{"state":null}' }) : route.continue());
  await panel(page).getByRole("button", { name: "Aceptar", exact: true }).click();
  await expect(panel(page).getByRole("alert")).toContainText("No pudimos guardar"); expect(calls).toEqual([]);
});
for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`compact accessible panel at ${viewport.width}px with reduced motion`, async ({ page }) => {
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: "reduce" }); await mockMeta(page);
    await page.goto("/"); await expect(panel(page)).toBeVisible();
    const box = await panel(page).boundingBox(); expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(12); expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width - 12);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height - 12);
    expect(box!.height).toBeLessThan(viewport.height * .55);
    for (const label of ["Rechazar", "Aceptar"]) expect((await panel(page).getByRole("button", { name: label, exact: true }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await panel(page).evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    await page.screenshot({ path: path.join("docs/qa/advertising-consent", `panel-${viewport.width}.png`), fullPage: false });
    await panel(page).getByRole("link", { name: "Más información sobre tus datos" }).click();
    await expect(page).toHaveURL(/\/privacidad$/); await expect(page.getByRole("heading", { level: 1 })).toContainText("Política");
    await expect(page.getByText("Borrador · Pendiente de confirmación legal")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Quién responde por tus datos" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "privacidad@invitanovi.com" })).toHaveAttribute("href", "mailto:privacidad@invitanovi.com");
    await expect(page.getByRole("link", { name: "324 4196436" })).toHaveAttribute("href", "tel:+573244196436");
    await panel(page).getByRole("button", { name: "Rechazar", exact: true }).click();
    await expect(panel(page)).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    await page.screenshot({ path: path.join("docs/qa/advertising-consent", `privacy-${viewport.width}.png`), fullPage: true });
  });
}

test("explicit consent starts Pixel, captures post-choice browser ID, and revocation stops events", async ({ page, context }, testInfo) => {
  const env = loadTestEnv(); const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const calls: unknown[][] = []; let installed = 0;
  await page.exposeFunction("recordPixel", (...args: unknown[]) => calls.push(args));
  await page.route("https://connect.facebook.net/**", async route => {
    installed++;
    await route.fulfill({ contentType: "application/javascript", body: `document.cookie='_fbp=fb.1.1791403200000.123456; Path=/; SameSite=Lax'; const q=window.fbq.queue.slice(); window.fbq.callMethod=(...args)=>window.recordPixel(...args); q.forEach(args=>window.recordPixel(...args));` });
  });
  const campaign = `consent-${crypto.randomUUID()}`; const contact = `${crypto.randomUUID()}@novi.test`;
  await page.goto(`/invitaciones/cielo-floral/configurar?variant=cielo-luminoso&eventType=xv&utm_source=meta&utm_campaign=${campaign}`);
  await expect(page.getByRole("button", { name: "Aceptar", exact: true })).toBeVisible();
  expect(installed).toBe(0);
  await page.getByRole("button", { name: "Rechazar", exact: true }).click();
  expect(installed).toBe(0);
  await page.getByRole("button", { name: "Preferencias de privacidad", exact: true }).click();
  await page.getByRole("button", { name: "Aceptar", exact: true }).click();
  await expect.poll(() => installed).toBe(1);
  await expect.poll(() => calls.filter(call => call[1] === "PageView").length).toBe(1);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect.poll(() => calls.filter(call => call[1] === "PageView").length).toBe(2);
  await page.getByLabel("Tu nombre", { exact: true }).fill("Consent fixture");
  await page.getByRole("button", { name: "Email", exact: true }).click();
  await page.getByLabel("Tu email", { exact: true }).fill(contact);
  await page.getByLabel("Acepto que Novi me contacte sobre esta solicitud.").check();
  await page.getByRole("button", { name: "Enviar solicitud", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Recibimos tu solicitud" })).toBeVisible();
  const saved = await db.from("service_requests").select("analytics_lead_id,attribution,analytics_user_agent").eq("contact_value", contact).single();
  expect(saved.error).toBeNull();
  expect(saved.data!.attribution).toEqual({ utm_source: "meta", utm_campaign: campaign, advertising_consent: true, _fbp: "fb.1.1791403200000.123456" });
  expect(saved.data!.analytics_user_agent).toBeTruthy();
  await expect.poll(() => calls.filter(call => call[1] === "Lead")).toEqual([["track", "Lead", {}, { eventID: saved.data!.analytics_lead_id }]]);
  await page.getByRole("button", { name: "Preferencias de privacidad", exact: true }).click();
  await page.getByRole("button", { name: "Rechazar", exact: true }).click();
  await expect.poll(() => calls.some(call => call[0] === "consent" && call[1] === "revoke")).toBe(true);
  expect((await context.cookies()).some(cookie => cookie.name === "_fbp")).toBe(false);
  const count = calls.filter(call => call[0] === "track").length;
  await page.goto("/invitaciones");
  expect(calls.filter(call => call[0] === "track")).toHaveLength(count);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole("button", { name: "Preferencias de privacidad", exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`consent-${width}.png`), fullPage: true });
    await page.getByRole("button", { name: "Rechazar", exact: true }).click();
  }
});

test("revocation synchronizes an already consented second tab", async ({ page, context }) => {
  await mockMeta(page); await page.goto("/"); await expect(panel(page)).toBeVisible();
  await panel(page).getByRole("button", { name: "Aceptar", exact: true }).click(); await expect(panel(page)).toBeHidden();
  const other = await context.newPage(); const otherRequests = await mockMeta(other);
  await other.goto("/invitaciones"); await expect.poll(() => otherRequests.length).toBe(1);
  await page.getByRole("button", { name: "Preferencias de privacidad" }).click();
  await panel(page).getByRole("button", { name: "Rechazar", exact: true }).click(); await expect(panel(page)).toBeHidden();
  await expect.poll(() => other.evaluate(() => {
    const calls = (window as unknown as { __metaCalls: unknown[][] }).__metaCalls ?? [];
    return calls.some((call) => call[0] === "consent" && call[1] === "revoke");
  })).toBe(true);
  await other.reload(); await expect(panel(other)).toBeHidden(); expect(otherRequests).toHaveLength(1);
});


test("failed refusal stays blocked and visible after reload until the server saves it", async ({ page }) => {
  const calls = await mockMeta(page);
  await page.goto("/"); await expect(panel(page)).toBeVisible();
  await page.route("**/api/privacy", (route) => route.request().method() === "POST" ? route.fulfill({ status: 503, contentType: "application/json", body: '{"state":null}' }) : route.continue());
  await panel(page).getByRole("button", { name: "Rechazar", exact: true }).click();
  await expect(panel(page).getByRole("alert")).toContainText("No pudimos guardar");
  await page.reload();
  await expect(panel(page).getByRole("alert")).toContainText("No pudimos guardar");
  expect(calls).toEqual([]);
  await page.unroute("**/api/privacy");
  await panel(page).getByRole("button", { name: "Rechazar", exact: true }).click();
  await expect(panel(page)).toBeHidden();
  await page.reload(); await expect(panel(page)).toBeHidden(); expect(calls).toEqual([]);
});
