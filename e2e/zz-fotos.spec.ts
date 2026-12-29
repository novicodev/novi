import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { mkdirSync } from "node:fs";
import { hashOnboardingToken } from "../src/lib/onboarding/access";
import { loadTestEnv } from "../tests/helpers/test-env";
import { loginAsAdmin } from "./helpers/auth";
import { buildRequestQuote } from "../src/lib/commercial/quote";
mkdirSync("/tmp/fotos", { recursive: true });
test.use({ channel: "chromium" });
for (const [w, h] of [[1440, 1000], [1024, 800], [768, 1000], [390, 844], [320, 640]] as const) test.describe(`${w}`, () => {
  test.use({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1, hasTouch: w < 500, isMobile: w < 500 });
  test("fotos", async ({ page }) => {
    test.setTimeout(90000);
    const env = loadTestEnv(), db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const crea = async (nombre: string, quote: ReturnType<typeof buildRequestQuote> | null, mensaje: string, extra = {}) => {
      const r = await db.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`, idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: nombre, contact_channel: "whatsapp", contact_value: "+57 300 555 0142", event_type: "xv", event_date: "2027-03-14", message: mensaje, consent_at: new Date().toISOString(), source: "landing", status: "new", catalog_design_id: quote?.design.id ?? null, requested_addons: quote?.addons.map((a) => a.id) ?? [], commercial_snapshot: quote, ...extra }).select("id").single();
      expect(r.error).toBeNull(); return `/admin/requests/${r.data!.id}`;
    };
    const foto = async (p: Page, n: string, fullPage = false) => { expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), n).toBeLessThanOrEqual(0); await p.screenshot({ path: `/tmp/fotos/${w}-${n}.jpg`, type: "jpeg", quality: 82, fullPage }); };
    await loginAsAdmin(page);
    await page.goto(await crea("Laura Gómez", buildRequestQuote("vitral", "vidriera", ["music", "photo-gallery"]), "Diseño elegido: N°13 Vitral · 13-A Vidriera\n\nHola, quiero la de los vitrales, con música y las fotos de mi hija."));
    await page.getByLabel("Nombre del evento").fill("XV de Valentina"); await page.getByRole("radio", { name: /La mitad/ }).check();
    await page.evaluate(() => scrollTo(0, 0)); await foto(page, "a-pedido"); await foto(page, "a-completa", true);
    await page.route("**/admin/requests/*", (r) => (r.request().headers()["next-action"] ? r.abort() : r.continue()));
    await page.getByRole("radio", { name: /Sin pago/ }).check(); await page.getByRole("button", { name: "Confirmar pedido" }).click(); await expect(page.getByRole("button", { name: "Intentar de nuevo" })).toBeVisible(); await foto(page, "c-error");
    await page.unroute("**/admin/requests/*"); await page.getByRole("radio", { name: /La mitad/ }).check(); await page.getByRole("button", { name: "Intentar de nuevo" }).click();
    await expect(page.getByRole("heading", { name: "Pedido confirmado" })).toBeVisible(); await page.evaluate(() => scrollTo(0, 0)); await foto(page, "d-confirmado");
    await page.getByRole("link", { name: "Registrar pago", exact: true }).click(); await expect(page).toHaveURL(/tab=pagos/);
    await page.goto(await crea("Camila Rojas", buildRequestQuote("vino-editorial", "vino-tipografico", ["music"]), "Me encantó la del moño. La quiero con música."));
    await page.getByLabel("Nombre del evento").fill("XV de Mariana"); await page.getByRole("button", { name: "Confirmar pedido" }).click(); await page.waitForTimeout(400); await foto(page, "b-extra");
    const q = buildRequestQuote("rosa-ceremonial", "tul-floral", []); await page.goto(await crea("Paula Díaz", { ...q, base: { ...q.base, price: 49900 }, total: 49900 }, "Quiero la rosada."));
    await page.getByRole("button", { name: "Cambiar", exact: true }).click(); await foto(page, "e-abierto", true);
    await page.goto(await crea("Sara", null, "Llamó ayer", { source: "admin" })); await foto(page, "f-sin-diseno", true);
  });
});
