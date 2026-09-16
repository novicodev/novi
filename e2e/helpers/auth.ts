import { expect, type Page } from "@playwright/test";
import { loadTestEnv } from "../../tests/helpers/test-env";

/**
 * Real login through the /login form (design D4 — cookie injection is
 * discarded as brittle). The admin user comes from `pnpm seed:admin`.
 */
export async function loginAsAdmin(page: Page): Promise<void> {
  const env = loadTestEnv();
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(env.TEST_ADMIN_EMAIL);
  await page.getByLabel("Contraseña").fill(env.TEST_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  // The post-login landing may be the legacy event workspace or the current
  // project workspace; both are authenticated admin surfaces.
  await expect(page).toHaveURL(/\/admin\/(?:events|projects)$/);
}
