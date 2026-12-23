import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { createHmac } from "node:crypto";
import { loginAsAdmin } from "./helpers/auth";
import { loadTestEnv } from "../tests/helpers/test-env";

test.use({ channel: "chromium" });
for (const scenario of ["event", "disabled-design"] as const) {
  test(`server rejects forged ${scenario} and accepts the corrected Astro request`, async ({ page }) => {
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const contact = `eligibility-${crypto.randomUUID()}@novi.test`;
    await page.goto("/request?family=vino-editorial&variant=vino-tipografico&eventType=boda&configured=1");
    await page.getByRole("button", { name: "Rechazar", exact: true }).click();
    expect(await page.locator("#request-event option").evaluateAll((items) => items.map((item) => (item as HTMLOptionElement).value))).toEqual(["xv"]);
    await expect(page.locator("#request-event")).toHaveValue("xv");
    await page.getByLabel("Tu nombre", { exact: true }).fill("Eligibility synthetic");
    await page.getByRole("button", { name: "Email", exact: true }).click();
    await page.getByLabel("Tu email", { exact: true }).fill(contact);
    await page.getByLabel("Acepto que Novi me contacte sobre esta solicitud.").check();
    let forged = false;
    await page.route("**/request?*", async (route) => {
      const request = route.request();
      const body = request.postData();
      if (!forged && request.headers()["next-action"] && body?.includes(contact)) {
        forged = true;
        const tampered = scenario === "event" ? body.replace('"eventType":"xv"', '"eventType":"boda"')
          : body.replace('"familySlug":"vino-editorial"', '"familySlug":"luz-de-gracia"')
            .replace('"variantSlug":"vino-tipografico"', '"variantSlug":"arco-eucaristico"');
        expect(tampered).not.toBe(body);
        await route.continue({ postData: tampered });
      } else await route.continue();
    });
    await page.getByRole("button", { name: "Enviar solicitud", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: scenario === "event" ? "tipo de evento" : "no está disponible" })).toBeVisible();
    expect(forged).toBe(true);
    expect((await service.from("service_requests").select("id").eq("contact_value", contact)).data).toEqual([]);
    expect((await service.from("customers").select("id").eq("email", contact)).data).toEqual([]);
    await page.getByRole("button", { name: "Enviar solicitud", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Recibimos tu solicitud" })).toBeVisible();
    const saved = await service.from("service_requests").select("event_type,project_id,commercial_snapshot").eq("contact_value", contact).single();
    expect(saved.error).toBeNull();
    expect(saved.data).toMatchObject({ event_type: "xv", project_id: null, commercial_snapshot: { design: { id: "vino-editorial" } } });
  });
}

test("historical request replay returns original NULL evidence for an event now incompatible", async ({ page }) => {
  const env = loadTestEnv();
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const contact = `history-${crypto.randomUUID()}@novi.test`;
  const reference = `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;
  await page.goto("/request?family=vino-editorial&variant=vino-tipografico&configured=1");
  await page.getByRole("button", { name: "Rechazar", exact: true }).click();
  await page.getByLabel("Tu nombre", { exact: true }).fill("Historical synthetic");
  await page.getByRole("button", { name: "Email", exact: true }).click();
  await page.getByLabel("Tu email", { exact: true }).fill(contact);
  await page.getByLabel("Acepto que Novi me contacte sobre esta solicitud.").check();
  await page.route("**/request?*", async (route) => {
    const request = route.request();
    const body = request.postData();
    if (request.headers()["next-action"] && body?.includes(contact)) {
      const payload = JSON.parse(body)[0];
      const saved = await service.from("service_requests").insert({ public_ref: reference,
        idempotency_hash: createHmac("sha256", env.SERVICE_REQUEST_HMAC_SECRET).update(payload.idempotencyKey).digest("hex"),
        contact_name: payload.contactName, contact_channel: "email", contact_value: contact, event_type: "boda",
        catalog_design_id: "vino-editorial", commercial_snapshot: null, source: "e2e", consent_at: new Date().toISOString() });
      expect(saved.error).toBeNull();
      await route.continue({ postData: body.replace('"eventType":"xv"', '"eventType":"boda"') });
    } else await route.continue();
  });
  await page.getByRole("button", { name: "Enviar solicitud", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Recibimos tu solicitud" })).toBeVisible();
  await expect(page.getByText(reference, { exact: false }).first()).toBeVisible();
  expect((await service.from("service_requests").select("commercial_snapshot,project_id").eq("contact_value", contact)).data)
    .toEqual([{ commercial_snapshot: null, project_id: null }]);
});

test("admin cannot close incompatible historical intent into a new hierarchy", async ({ page }) => {
  const env = loadTestEnv();
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const contact = `close-${crypto.randomUUID()}@novi.test`;
  const saved = await service.from("service_requests").insert({ public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
    idempotency_hash: createHmac("sha256", env.SERVICE_REQUEST_HMAC_SECRET).update(crypto.randomUUID()).digest("hex"), contact_name: "Historical incompatible", contact_channel: "email", contact_value: contact,
    event_type: "boda", catalog_design_id: "vino-editorial", consent_at: new Date().toISOString(), source: "e2e", status: "qualified" }).select("id").single();
  expect(saved.error).toBeNull();
  await loginAsAdmin(page);
  await page.goto(`/admin/requests/${saved.data!.id}`);
  await page.getByLabel("Nombre del evento", { exact: true }).fill("Boda de prueba");
  await page.getByLabel("Variante confirmada").selectOption("vino-tipografico");
  await page.getByLabel("Destino de entrega").selectOption("astro");
  await page.getByRole("button", { name: "Confirmar pedido", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "tipo de evento" })).toBeVisible();
  expect((await service.from("service_requests").select("project_id").eq("id", saved.data!.id).single()).data?.project_id).toBeNull();
  expect((await service.from("customers").select("id").eq("email", contact)).data).toEqual([]);
});
