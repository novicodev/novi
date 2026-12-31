import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { syntheticAstroOrder as buildOrderSnapshot } from "../tests/helpers/commercial-fixtures";
import { hashOnboardingToken } from "../src/lib/onboarding/access";
import { loginAsAdmin } from "./helpers/auth";

test.use({ channel: "chromium" });
for (const width of [390, 1440]) {
  test(`payment → explicit activation → reload and rotation at ${width}px`, async ({ page }) => {
    test.setTimeout(90000);
    const env = loadTestEnv();
    const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const actor = (await db.auth.admin.listUsers({ perPage: 1000 })).data.users.find((user) => user.app_metadata.role === "admin")!;
    const nonce = crypto.randomUUID();
    const request = await db.from("service_requests").insert({ public_ref: `sol-${nonce.replaceAll("-", "").slice(0, 12)}`, idempotency_hash: hashOnboardingToken(nonce), contact_name: "Activación de prueba", contact_channel: "email", contact_value: `${nonce}@novi.test`, event_type: "xv", consent_at: new Date().toISOString(), status: "qualified", source: "e2e", requested_addons: ["novi-rsvp"], catalog_design_id: "cielo-floral" }).select("id,updated_at").single();
    expect(request.error).toBeNull();
    const converted = await db.rpc("confirm_base_invitation_request", {
      p_request_id: request.data!.id, p_event_name: "XV Activación", p_catalog_design_id: "cielo-floral", p_slug: `activation-${nonce.slice(0, 8)}`,
      p_total: 100000, p_deposit: 50000, p_confirmed_addons: ["novi-rsvp"], p_actor_user_id: actor.id, p_expected_updated_at: request.data!.updated_at,
      p_commercial_snapshot: buildOrderSnapshot({ eventName: "XV Activación", catalogDesignId: "cielo-floral", confirmedAddonIds: ["novi-rsvp"], agreedTotal: 100000, adjustmentReason: "Precio fixture de activación", paymentMode: "half" }),
    });
    expect(converted.error).toBeNull();
    const projectId = converted.data.project_id;
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: 900 });
    await loginAsAdmin(page);
    await page.goto(`/admin/projects/${projectId}`);
    const progress = page.getByRole("region", { name: "Pago y formulario", exact: true });
    const organizer = page.locator("section").filter({ has: page.getByRole("heading", { name: "Acceso del organizador", exact: true }) });
    const nextStep = page.locator("[data-next-action]");
    await expect(progress).toContainText("Registrar pago confirmado");
    await expect(nextStep).toHaveText("Registrar pago");
    // The organizer access lives in Invitados and the private form in Datos y fotos (#375).
    await page.getByRole("link", { name: "Invitados", exact: true }).click();
    await expect(organizer).toContainText("Pendiente de activación");
    await expect(organizer.getByRole("button", { name: "Crear acceso", exact: true })).toBeDisabled();
    await page.getByRole("link", { name: "Datos y fotos", exact: true }).click();
    await expect(page.getByRole("button", { name: "Habilitar formulario", exact: true })).toBeDisabled();
    await page.getByRole("link", { name: "Resumen", exact: true }).click();
    await progress.getByRole("button", { name: "Ir a Pagos", exact: true }).focus();
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Registrar pago", exact: true }).click();
    await expect(page.locator("#payment-amount")).toHaveValue("50.000");
    await page.locator("#payment-receipt").setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) });
    await page.getByRole("button", { name: "Guardar pago", exact: true }).click();
    await expect(progress).toContainText("Habilitar formulario mediante una acción explícita");
    await expect(nextStep).toHaveText("Habilitar formulario");
    expect((await db.from("project_onboarding_access").select("id").eq("project_id", projectId)).data).toEqual([]);
    expect((await db.from("project_entitlement_grants").select("entitlement").eq("project_id", projectId)).data).toEqual([]);
    await progress.getByRole("button", { name: "Gestionar formulario", exact: true }).click();
    await expect(page.locator("#formulario-privado")).toBeFocused();
    await page.getByRole("button", { name: "Habilitar formulario", exact: true }).click();
    const privateLink = page.getByText(/^http:\/\/127\.0\.0\.1:3100\/start\//);
    await expect(privateLink).toBeVisible();
    const firstUrl = (await privateLink.textContent())!;
    await page.getByRole("button", { name: "Copiar enlace", exact: true }).last().click();
    await expect(page.getByRole("link", { name: "Enviar por WhatsApp", exact: true })).toHaveAttribute("href", new RegExp(encodeURIComponent(firstUrl)));
    await page.screenshot({ path: `docs/verification/admin-activation/ready-${width}.png`, fullPage: true });
    await page.getByRole("link", { name: "Invitados", exact: true }).click();
    await expect(organizer.getByRole("button", { name: "Crear acceso", exact: true })).toBeEnabled();
    await page.getByRole("link", { name: "Datos y fotos", exact: true }).click();
    await expect(privateLink).toHaveCount(0);
    await expect(page.getByText(/no puede recuperarse desde su hash/)).toBeVisible();
    await page.getByRole("button", { name: "Generar enlace nuevo", exact: true }).click();
    await expect(page.locator("#formulario-privado").getByRole("alert")).toContainText("invalida el anterior");
    await page.getByRole("button", { name: "Confirmar rotar", exact: true }).click();
    await expect(privateLink).toBeVisible();
    const secondUrl = (await privateLink.textContent())!;
    expect(secondUrl).not.toBe(firstUrl);
    for (const url of [firstUrl, secondUrl]) {
      const client = await page.context().newPage();
      await client.goto(url);
      if (url === firstUrl) await expect(client.getByRole("heading", { name: "Enlace no disponible" })).toBeVisible();
      else await expect(client.locator("#xvDisplayName")).toBeVisible();
      await client.close();
    }
    const accessSnapshot = async () => {
      const result = await db.from("project_onboarding_access").select("status,revision,token_hash").eq("project_id", projectId).single();
      expect(result.error).toBeNull();
      return result.data!;
    };
    const grantsSnapshot = async () => {
      const result = await db.from("project_entitlement_grants").select("entitlement,source").eq("project_id", projectId).order("entitlement");
      expect(result.error).toBeNull();
      return result.data;
    };
    const issued = await accessSnapshot();
    const grants = await grantsSnapshot();
    // A correction must be visible and must block server operations even with an existing token.
    expect((await db.from("project_payments").update({ status: "refunded" }).eq("project_id", projectId)).error).toBeNull();
    const marker = crypto.randomUUID();
    await page.evaluate((value) => { (window as Window & { refreshMarker?: string }).refreshMarker = value; }, marker);
    const form = page.locator("#formulario-privado");
    await form.getByRole("textbox").fill("Convenio de prueba aprobado por administración");
    // The page still has ready=true. The server rejects rotation, then the
    // action's router.refresh() delivers ready=false without losing local state.
    await form.getByRole("button", { name: "Generar enlace nuevo", exact: true }).click();
    await form.getByRole("button", { name: "Confirmar rotar", exact: true }).click();
    await expect(form).toContainText("Bloqueado por condición comercial");
    expect(await page.evaluate(() => (window as Window & { refreshMarker?: string }).refreshMarker)).toBe(marker);
    await expect(form.getByRole("textbox")).toHaveValue("Convenio de prueba aprobado por administración");
    await expect(privateLink).toHaveCount(0);
    await expect(form.getByRole("link", { name: "Enviar por WhatsApp", exact: true })).toHaveCount(0);
    await expect(form.getByRole("button", { name: "Confirmar rotar", exact: true })).toBeDisabled();
    await expect(form.getByRole("button", { name: "Revocar enlace", exact: true })).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `docs/verification/admin-activation/activation-${width}.png`, fullPage: true });
    expect(await accessSnapshot()).toEqual(issued);
    expect(await grantsSnapshot()).toEqual(grants);
    if (width === 390) {
      // The audited exception is still an explicit action. It restores the
      // canonical evidence without issuing a token or granting another service.
      await form.getByRole("button", { name: "Registrar excepción de pago", exact: true }).click();
      await expect(privateLink).toHaveText(secondUrl);
      await expect(form.getByRole("button", { name: "Generar enlace nuevo", exact: true })).toBeEnabled();
      const audit = await db.from("project_activity").select("actor_user_id,metadata").eq("project_id", projectId).eq("event_type", "onboarding_payment_exception").single();
      expect(audit.error).toBeNull();
      expect(audit.data).toMatchObject({ actor_user_id: actor.id, metadata: { reason: "Convenio de prueba aprobado por administración" } });
      expect(await accessSnapshot()).toEqual(issued);
    } else {
      // Organizer access lives in Invitados (#375) and is blocked by the same evidence.
      await page.getByRole("link", { name: "Invitados", exact: true }).click();
      await expect(organizer).toContainText("Bloqueada por los controles actuales");
      await expect(organizer.getByRole("button", { name: "Crear acceso", exact: true })).toBeDisabled();
      await page.getByRole("link", { name: "Datos y fotos", exact: true }).click();
      await form.getByRole("button", { name: "Revocar enlace", exact: true }).click();
      await form.getByRole("button", { name: "Confirmar revocar", exact: true }).click();
      await expect(form).toContainText("Enlace revocado.");
      const revoked = await accessSnapshot();
      expect(revoked).toEqual({ ...issued, status: "revoked", revision: issued.revision + 1 });
      await page.getByRole("link", { name: "Pagos", exact: true }).click();
      await page.getByRole("button", { name: "Registrar pago", exact: true }).click();
      await page.locator("#payment-receipt").setInputFiles({ name: "restored.png", mimeType: "image/png", buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) });
      await page.getByRole("button", { name: "Guardar pago", exact: true }).click();
      await expect(progress).toContainText("Gestionar acceso existente");
      await progress.getByRole("button", { name: "Gestionar formulario", exact: true }).click();
      await expect(form.getByRole("button", { name: "Generar enlace nuevo", exact: true })).toBeEnabled();
      await expect(privateLink).toHaveCount(0);
      expect(await accessSnapshot()).toEqual(revoked);
    }
    expect(await grantsSnapshot()).toEqual(grants);
    expect(await page.evaluate(() => (window as Window & { refreshMarker?: string }).refreshMarker)).toBe(marker);
    expect(errors).toEqual([]);
  });
}
