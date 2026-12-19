import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loginAsAdmin } from "./helpers/auth";
import { makeRunId } from "./helpers/naming";
import { syntheticAstroOrder as buildOrderSnapshot } from "../tests/helpers/commercial-fixtures";
import { loadTestEnv } from "../tests/helpers/test-env";

const pngReceipt = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const copAmount = (amount: string) => new RegExp(`\\$[\\s\\u00a0]${amount}`);

test.describe("admin payment journey", () => {
  test("persists a manual payment, correction, receipt boundary, and list signal after reload", async ({ page }) => {
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });
    const runId = makeRunId();
    let customerId: string | null = null;
    let orderId: string | null = null;
    let projectId: string | null = null;

    try {
      const [{ data: packageRow, error: packageError }, { data: templateRow, error: templateError }] = await Promise.all([
        service.from("packages").select("id").limit(1).single(),
        service.from("templates").select("id").limit(1).single(),
      ]);
      expect(packageError).toBeNull();
      expect(templateError).toBeNull();

      const customer = await service.from("customers").insert({
        name: `Payment journey ${runId}`,
        email: `payment-journey-${runId}@novi.test`,
      }).select("id").single();
      expect(customer.error).toBeNull();
      customerId = customer.data!.id;

      const order = await service.from("orders").insert({
        customer_id: customerId,
        package_id: packageRow!.id,
        total: 100_000,
        deposit_amount: 50_000,
        commercial_snapshot: buildOrderSnapshot({ eventName: "Payment journey", catalogDesignId: "cielo-floral", confirmedAddonIds: [], agreedTotal: 100_000, adjustmentReason: "Prueba de precio acordado", paymentMode: "half" }),
        currency: "COP",
        status: "draft",
      }).select("id").single();
      expect(order.error).toBeNull();
      orderId = order.data!.id;

      const slug = `payment-journey-${runId}`.toLowerCase();
      const project = await service.from("projects").insert({
        customer_id: customerId,
        order_id: orderId,
        package_id: packageRow!.id,
        template_id: templateRow!.id,
        slug,
        status: "draft",
      }).select("id").single();
      expect(project.error).toBeNull();
      projectId = project.data!.id;

      await loginAsAdmin(page);
      await page.goto(`/admin/projects/${projectId}`);
      await page.getByRole("link", { name: "Pagos", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Registrar pago manual" })).toBeVisible();
      await expect(page.getByLabel("Historial de pagos")).toContainText("Aún no hay pagos registrados");

      await page.getByRole("button", { name: "Registrar pago" }).click();
      await expect(page.getByText("Anticipo del 50%", { exact: false })).toBeVisible();
      await expect(page.locator("#payment-amount")).toHaveValue("50.000");
      await page.locator("#payment-type").selectOption("balance");
      await expect(page.locator("#payment-amount")).toHaveValue("100.000");
      await page.locator("#payment-type").selectOption("deposit");
      await expect(page.locator("#payment-amount")).toHaveValue("50.000");
      await page.locator("#payment-amount").fill("45000");
      await page.locator("#payment-type").selectOption("other");
      await page.locator("#payment-type").selectOption("deposit");
      await expect(page.locator("#payment-amount")).toHaveValue("45.000");
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.screenshot({ path: `docs/verification/payment-option/payment-${width}.png`, fullPage: true });
      }
      await page.locator("#payment-amount").fill("50000");
      await page.locator("#payment-receipt").setInputFiles({
        name: "receipt.png",
        mimeType: "image/png",
        buffer: pngReceipt,
      });
      await page.getByRole("button", { name: "Guardar pago" }).click();
      await expect(page.getByRole("status")).toContainText("Pago registrado correctamente");
      await expect(page.getByLabel("Historial de pagos")).toContainText("Anticipo");
      await expect(page.getByLabel("Historial de pagos")).toContainText(copAmount("50\\.000"));

      const receipt = page.getByRole("link", { name: "Ver comprobante" });
      await expect(receipt).toHaveAttribute("href", new RegExp(`^/admin/projects/${projectId}/payments/[0-9a-f-]+/receipt$`));

      await page.reload();
      await page.getByRole("link", { name: "Pagos", exact: true }).click();
      await expect(page.getByLabel("Historial de pagos")).toContainText(copAmount("50\\.000"));
      await expect(page.getByText("Anticipo del 50%", { exact: false })).toBeVisible();
      await page.getByRole("button", { name: "Registrar pago", exact: true }).click();
      await expect(page.locator("#payment-amount")).toHaveValue("");
      await page.getByRole("button", { name: "Cerrar formulario" }).click();
      await page.getByRole("button", { name: "Corregir pago" }).click();
      await page.getByLabel("Monto").fill("60000");
      await page.getByLabel("Motivo de corrección *").fill("Se corrigió el valor recibido en el comprobante.");
      await page.getByRole("button", { name: "Guardar corrección" }).click();
      await expect(page.getByLabel("Historial de pagos")).toContainText(copAmount("60\\.000"));

      await page.reload();
      await page.getByRole("link", { name: "Pagos", exact: true }).click();
      await expect(page.getByLabel("Historial de pagos")).toContainText(copAmount("60\\.000"));

      const payment = await service.from("project_payments").select("id, amount, revision").eq("project_id", projectId).single();
      expect(payment.error).toBeNull();
      expect(payment.data).toMatchObject({ amount: 60_000, revision: 1 });
      const activity = await service.from("project_activity").select("event_type").eq("project_id", projectId).eq("event_type", "payment_updated").maybeSingle();
      expect(activity.error).toBeNull();
      expect(activity.data?.event_type).toBe("payment_updated");

      await page.goto("/admin/projects");
      await page.getByPlaceholder("Buscar por cliente, slug, paquete o plantilla…").fill(slug);
      await expect(page.getByRole("article").filter({ hasText: slug }).getByText("Parcial", { exact: true })).toBeVisible();
    } finally {
      if (projectId) await service.from("projects").delete().eq("id", projectId);
      if (orderId) await service.from("orders").delete().eq("id", orderId);
      if (customerId) await service.from("customers").delete().eq("id", customerId);
    }
  });
});
