import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { loadTestEnv } from "../tests/helpers/test-env";

for (const consent of ["granted", "denied"] as const) {
  test(`post-request WhatsApp Contact respects ${consent} consent and shares its persisted ID`, async ({ page }) => {
    const env = loadTestEnv();
    const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const calls: unknown[][] = [];
    await page.exposeFunction("recordPixel", (...args: unknown[]) => calls.push(args));
    await page.route("https://connect.facebook.net/**", route => route.fulfill({
      contentType: "application/javascript",
      body: "document.cookie='_fbp=fb.1.1791403200000.123456; Path=/; SameSite=Lax'; const q=window.fbq.queue.slice(); window.fbq.callMethod=(...args)=>window.recordPixel(...args); q.forEach(args=>window.recordPixel(...args));",
    }));
    const email = `${crypto.randomUUID()}@novi.test`;
    await page.goto("/invitaciones/cielo-floral/configurar?variant=cielo-luminoso&eventType=xv&utm_source=meta");
    await page.getByRole("button", { name: consent === "granted" ? "Aceptar" : "Rechazar", exact: true }).click();
    await expect(page.getByRole("complementary", { name: "¿Nos permites medir nuestros anuncios?" })).toBeHidden();
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await page.getByLabel("Tu nombre", { exact: true }).fill("Contact fixture");
    await page.getByRole("button", { name: "Email", exact: true }).click();
    await page.getByLabel("Tu email", { exact: true }).fill(email);
    await page.getByLabel("Acepto que Novi me contacte sobre esta solicitud.").check();
    await page.getByRole("button", { name: "Enviar solicitud", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Recibimos tu solicitud" })).toBeVisible();
    const saved = await db.from("service_requests").select("id,public_ref").eq("contact_value", email).single();
    expect(saved.error).toBeNull();
    expect(calls.filter(call => call[1] === "Contact")).toEqual([]);
    const clicks = () => db.from("commercial_analytics_events").select("id,advertising_consent_revision,attribution").eq("name", "WhatsAppClick").eq("request_id", saved.data!.id);
    expect((await clicks()).data).toEqual([]);
    const link = page.getByRole("link", { name: "Continuar por WhatsApp", exact: true });
    await expect(link).toHaveAttribute("href", /^https:\/\/wa.me\//);
    // Prevent external navigation while exercising the real handler.
    await link.evaluate(element => element.addEventListener("click", event => event.preventDefault()));
    await link.click();
    await expect.poll(async () => (await clicks()).data?.length).toBe(1);
    const click = (await clicks()).data![0];
    if (consent === "granted") {
      await expect.poll(() => calls.filter(call => call[1] === "Contact")).toEqual([["track", "Contact", {}, { eventID: click.id }]]);
      expect(click.advertising_consent_revision).toBeGreaterThan(0);
    } else {
      expect(calls.filter(call => call[0] === "track")).toEqual([]);
      expect(click.advertising_consent_revision).toBeNull();
      expect(click.attribution).not.toHaveProperty("_fbp");
    }
    // A retry preserves the same row and deduplication identity.
    const retry = await page.request.post("/api/analytics", {
      headers: { origin: env.BASE_URL },
      data: { name: "WhatsAppClick", occurrenceId: click.id, payload: { reference: saved.data!.public_ref } },
    });
    expect(retry.status()).toBe(204);
    expect((await clicks()).data).toHaveLength(1);
  });
}
