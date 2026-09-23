import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { hashOnboardingToken } from "../src/lib/onboarding/access";
import { makeRunId } from "./helpers/naming";

/**
 * private-request-project-onboarding E2E (2026-09-02, ADR-0011):
 * /request (RequestForm) → service_request (new) → admin califica → Crear proyecto → /start/:token → wizard privado → finalizar → ready
 */
test.describe("private request → conversion → onboarding", () => {
  test("request creates only solicitud (no proyecto) y expone referencia opaca", async ({ page }) => {
    const runId = makeRunId();
    await page.goto("/request");
    // /request muestra RequestForm, no el wizard declarativo público
    await expect(page.getByRole("heading", { name: /Solicita tu invitación/i })).toBeVisible();
    // El wizard de tipo cards no debe estar en la ruta pública
    await expect(page.getByTestId("type-card-boda")).toHaveCount(0);
    await expect(page.getByTestId("wizard-shell")).toHaveCount(0);

    // Completar RequestForm (campos del formulario comercial)
    await page.getByLabel(/Nombre completo/i).fill(`E2E ${runId}`);
    // Contact channel + value: try email path
    const emailInput = page.getByLabel(/Email/i);
    if (await emailInput.count()) await emailInput.fill(`e2e-${runId}@example.com`);
    const msg = page.getByLabel(/Mensaje/i);
    if (await msg.count()) await msg.fill("Solicitud E2E para flujo privado");
    const consent = page.getByLabel(/Acepto/i);
    if (await consent.count()) await consent.check();
    else {
      const cb = page.locator('input[type="checkbox"]').first();
      if (await cb.count()) await cb.check();
    }
    await page.getByRole("button", { name: /Solicitar|Enviar solicitud/i }).click();
    // Éxito expone referencia opaca, no borrador/slug
    await expect(page.getByTestId("request-success")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("request-success")).not.toContainText("borrador", { timeout: 5_000 });
  });

  test("start con token inválido/revocado es indistinguible", async ({ page }) => {
    await page.goto("/start/invalid-token-1234567890abcdef1234567890");
    await expect(page.getByRole("heading", { name: /Enlace no disponible/i })).toBeVisible();
    await page.goto("/start/00000000-0000-0000-0000-000000000000");
    await expect(page.getByRole("heading", { name: /Enlace no disponible/i })).toBeVisible();
  });

  test.skip("doble conversión no duplica (requiere supabase local + admin)", async () => {
    // Requiere: crear service_request, calificar a qualified, convertir dos veces y verificar mismo project_id
    // Cubierto en tests/integration/private-project-onboarding.test.ts
  });

  test.skip("checkpoint reanudable y finalización draft→ready (requiere token válido)", async () => {
    // Secuencia completa: /request → admin qualified → Crear proyecto → /start/:token
    // → guardar secciones (event/brief) → recargar → reanuda en siguiente sección → assets → finalizar → ready
  });

  test("cards XV permiten teclado y persisten vestimenta y regalos en un checkpoint", async ({ page }) => {
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });
    const runId = makeRunId();
    const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
    const projectId = crypto.randomUUID();
    let customerId: string | null = null;
    let orderId: string | null = null;

    const packages = await service.from("packages").select("id, capabilities");
    const packageRow = packages.data?.find((item) => {
      const capabilities = (item.capabilities ?? []) as string[];
      return capabilities.includes("dress_code") && capabilities.includes("gifts");
    });
    expect(packageRow, "Se necesita un paquete local con dress_code y gifts").toBeTruthy();

    const packageTemplate = await service
      .from("package_templates")
      .select("template_id")
      .eq("package_id", packageRow!.id)
      .limit(1)
      .maybeSingle();
    expect(packageTemplate.data?.template_id).toBeTruthy();

    const users = await service.auth.admin.listUsers();
    const admin = users.data.users.find((user) => user.email === env.TEST_ADMIN_EMAIL);
    expect(admin, "El admin E2E debe estar sembrado").toBeTruthy();

    try {
      const customer = await service.from("customers").insert({
        name: `XV visual ${runId}`,
        email: `xv-visual-${runId}@example.com`,
      }).select("id").single();
      expect(customer.error).toBeNull();
      customerId = customer.data!.id;

      const order = await service.from("orders").insert({
        customer_id: customerId,
        package_id: packageRow!.id,
        total: 0,
      }).select("id").single();
      expect(order.error).toBeNull();
      orderId = order.data!.id;

      const project = await service.from("projects").insert({
        id: projectId,
        customer_id: customerId,
        order_id: orderId,
        package_id: packageRow!.id,
        template_id: packageTemplate.data!.template_id,
        slug: `xv-visual-${runId}`.toLowerCase(),
        status: "draft",
      });
      expect(project.error).toBeNull();

      const event = await service.from("events").insert({
        project_id: projectId,
        slug: `xv-visual-${runId}`.toLowerCase(),
        name: `XV visual ${runId}`,
        type: "xv",
        status: "draft",
        form_answers: { type: "xv" },
        invitation_config: {},
      });
      expect(event.error).toBeNull();

      const access = await service.from("project_onboarding_access").insert({
        project_id: projectId,
        token_hash: hashOnboardingToken(token),
        issued_by: admin!.id,
        current_step: "xv-content",
      });
      expect(access.error).toBeNull();

      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/start/${token}`);

      const textModeGroup = page.getByRole("radiogroup", { name: /ya tienes pensado qué quieres decir/i });
      await textModeGroup.getByRole("radio", { name: /^No, quiero que Novi me ayude/i }).click();

      const giftGroup = page.getByRole("radiogroup", { name: /regalos/i });
      const firstGiftCard = await giftGroup.locator('[data-slot="card"]').nth(0).boundingBox();
      const secondGiftCard = await giftGroup.locator('[data-slot="card"]').nth(1).boundingBox();
      expect(firstGiftCard?.y).toBe(secondGiftCard?.y);
      expect(firstGiftCard?.x).not.toBe(secondGiftCard?.x);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
      const cashOption = giftGroup.getByRole("radio", { name: /^Lluvia de sobres Los invitados/i });
      await cashOption.focus();
      await expect(cashOption).toBeFocused();
      await cashOption.press("ArrowRight");
      await expect(giftGroup.getByRole("radio", { name: /^Regalos Los invitados podrán/i })).toBeChecked();
      await giftGroup.getByRole("radio", { name: /^Regalos Los invitados podrán/i }).click();

      const dressGroup = page.getByRole("radiogroup", { name: /cómo quieres que se vistan/i });
      await dressGroup.getByRole("radio", { name: /^Formal Vestido/i }).click();
      await page.getByRole("button", { name: "Continuar" }).click();
      await expect(page.getByRole("heading", { name: /Dirección creativa/i })).toBeVisible();

      const saved = await service.from("events").select("form_answers").eq("project_id", projectId).single();
      expect(saved.error).toBeNull();
      expect(saved.data?.form_answers).toMatchObject({
        xvDressCode: "formal",
        xvGifts: "other",
        xvTextMode: "novi_proposes",
      });
    } finally {
      await service.from("projects").delete().eq("id", projectId);
      if (orderId) await service.from("orders").delete().eq("id", orderId);
      if (customerId) await service.from("customers").delete().eq("id", customerId);
    }
  });

  test.skip("eliminación de asset scope por token (requiere token válido)", async () => {
    // Subir asset vía uploadProjectOnboardingAsset → listar → eliminar → verificar borrado de storage y row
  });
});
