import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loginAsAdmin } from "./helpers/auth";
import { loadTestEnv } from "../tests/helpers/test-env";
import { dashboardFixtures } from "../tests/helpers/dashboard-fixtures";

for (const width of [390, 1440]) {
  test(`dashboard recommendations navigate without commercial writes at ${width}px`, async ({ page }) => {
    test.setTimeout(90000);
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const users = await service.auth.admin.listUsers();
    const actor = users.data.users.find((u) => u.email === env.TEST_ADMIN_EMAIL)!;
    const fixture = await dashboardFixtures(service, actor.id);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    try {
      await page.setViewportSize({ width, height: 900 });
      await loginAsAdmin(page);
      await page.goto("/admin");
      const section = page.locator("#proximos-pasos");
      await expect(section.locator("li")).toHaveCount(5);
      await section.getByRole("link", { name: /Ver todos/ }).focus();
      await expect(section.getByRole("link", { name: /Ver todos/ })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/steps=all/);
      const item = (name: string) => section.locator("li").filter({ hasText: name });
      await expect(item(`Qualified ${fixture.tag}`)).toContainText("Pedido pendiente de confirmar");
      await expect(item(`Broken ${fixture.tag}`)).toContainText("convertida sin proyecto vinculado");
      await expect(item(`Followup ${fixture.tag}`)).toContainText("sin calificar");
      await expect(item(fixture.unpaid.name)).toContainText(/Falta.*30\.000.*para iniciar/);
      await expect(item(fixture.unpaid.name)).not.toContainText("listo para diseñar");
      await expect(item(fixture.activation.name)).toContainText("Formulario pendiente de habilitar");
      await expect(item(fixture.waiting.name)).toContainText("onboarding esperando");
      await expect(item(fixture.ready.name)).toContainText("listo para diseñar");
      await expect(section.locator(`a[href='/admin/requests/${fixture.unpaid.requestId}']`)).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: `docs/verification/dashboard-next-steps/dashboard-${width}.png`, fullPage: false });

      await item(`Qualified ${fixture.tag}`).getByRole("link", { name: "Revisar pedido" }).click();
      await expect(page).toHaveURL(new RegExp(`/admin/requests/${fixture.qualified}$`));
      await expect(page.getByRole("definition").filter({ hasText: `Qualified ${fixture.tag}` }).first()).toBeVisible();
      await page.goto("/admin?steps=all");
      await item(fixture.unpaid.name).getByRole("link", { name: "Ver Pagos" }).click();
      await expect(page).toHaveURL(new RegExp(`${fixture.unpaid.id}\\?tab=pagos$`));
      await expect(page.getByRole("heading", { name: "Registrar pago manual" })).toBeVisible();
      await page.reload();
      await expect(page.getByRole("heading", { name: "Registrar pago manual" })).toBeVisible();
      await page.goto("/admin?steps=all");
      await item(fixture.activation.name).getByRole("link", { name: "Revisar activación" }).click();
      await expect(page).toHaveURL(/tab=resumen#activacion$/);
      await expect(page.locator("#activacion")).toBeInViewport();
      await expect(page.locator("#activacion")).toContainText("Sin enlace generado");
      const accesses = await service.from("project_onboarding_access").select("project_id").in("project_id", [fixture.unpaid.id, fixture.activation.id]);
      expect(accesses.data).toEqual([]);
      const payments = await service.from("project_payments").select("amount").eq("project_id", fixture.unpaid.id);
      expect(payments.data).toEqual([{ amount: 20000 }]);
      expect(errors).toEqual([]);
    } finally {
      await fixture.cleanup();
    }
  });
}
