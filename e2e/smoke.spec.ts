import { expect, test } from "@playwright/test";

/**
 * Smoke E2E (task 1.9): validates the whole harness — local Supabase guard,
 * prod-build webServer on :3100, Chromium — by loading the public landing as
 * an anonymous visitor. No writes, no auth.
 */
test.describe("smoke", () => {
  test("anonymous visitor sees the public landing", async ({ page, request }) => {
    const res = await request.get("/");
    expect(res.status()).toBe(200);

    await page.goto("/");
    await expect(page.locator("#landing-title")).toContainText("Tu celebración");
    await expect(page).toHaveTitle(/Invitaciones/);
  });
});
