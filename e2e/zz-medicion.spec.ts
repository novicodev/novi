import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { loadTestEnv } from "../tests/helpers/test-env";
async function meta(page: Page) {
  const calls: unknown[][] = [];
  await page.exposeFunction("recordPixel", (...args: unknown[]) => calls.push(args));
  await page.route("https://connect.facebook.net/**", route => route.fulfill({ contentType: "application/javascript",
    body: "document.cookie='_fbp=fb.1.1791403200000.123456; Path=/; SameSite=Lax'; const q=window.fbq.queue.slice(); window.fbq.callMethod=(...args)=>window.recordPixel(...args); q.forEach(args=>window.recordPixel(...args));" }));
  await page.route("https://wa.me/**", route => route.abort());
  return calls;
}
const contacts = (calls: unknown[][]) => calls.filter(call => call[1] === "Contact");
const panel = (page: Page) => page.getByRole("complementary", { name: "¿Nos permites medir nuestros anuncios?" });
for (const choice of ["Aceptar", "Rechazar"]) test(`botones publicos de WhatsApp: ${choice}`, async ({ page }) => {
  const calls = await meta(page);
  await page.goto("/"); await panel(page).getByRole("button", { name: choice, exact: true }).click(); await expect(panel(page)).toBeHidden();
  for (const path of ["/", "/invitaciones"]) {
    await page.goto(path);
    if (choice === "Aceptar") await expect.poll(() => calls.filter(call => call[1] === "PageView").length).toBeGreaterThan(0);
    const before = contacts(calls).length;
    for (const name of ["WhatsApp (abre en otra pestaña)", "Escribir por WhatsApp (abre en otra pestaña)"]) {
      const link = page.getByRole("link", { name, exact: true }); await expect(link).toHaveAttribute("href", /^https:\/\/wa\.me\//);
      await link.evaluate(element => element.addEventListener("click", event => event.preventDefault())); await link.click();
    }
    await page.waitForTimeout(800);
    expect(contacts(calls).length - before).toBe(choice === "Aceptar" ? 2 : 0);
  }
  if (choice === "Aceptar") expect(new Set(contacts(calls).map(call => JSON.stringify(call[3]))).size).toBe(4); else expect(calls).toEqual([]);
});
test("el clic del anuncio llega a la solicitud si acepta paginas despues", async ({ page }) => {
  const env = loadTestEnv(); const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  await meta(page); const email = `${crypto.randomUUID()}@novi.test`; const campaign = `c-${crypto.randomUUID()}`;
  await page.goto(`/?utm_source=meta&utm_campaign=${campaign}&fbclid=ClicDePrueba123`); await expect(panel(page)).toBeVisible();
  await page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Diseños" }).click(); await expect(page).toHaveURL(/\/invitaciones$/);
  expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }))).not.toContain("ClicDePrueba123");
  await page.getByRole("link", { name: /^Pedir\s*: Hilo azul/ }).click(); await expect(page).toHaveURL(/configurar/);
  await panel(page).getByRole("button", { name: "Aceptar", exact: true }).click(); await expect(panel(page)).toBeHidden();
  await page.reload();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Tu nombre", { exact: true }).fill("Medicion fixture"); await page.getByRole("button", { name: "Email", exact: true }).click();
  await page.getByLabel("Tu email", { exact: true }).fill(email); await page.getByLabel("Acepto que Novi me contacte sobre esta solicitud.").check();
  await page.getByRole("button", { name: "Enviar solicitud", exact: true }).click(); await expect(page.getByRole("heading", { name: "Recibimos tu solicitud" })).toBeVisible();
  const saved = await db.from("service_requests").select("attribution").eq("contact_value", email).single();
  expect(saved.data!.attribution).toMatchObject({ utm_source: "meta", utm_campaign: campaign, advertising_consent: true, fbclid: "ClicDePrueba123", _fbp: "fb.1.1791403200000.123456" });
});
