import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { seedReactRsvpProject } from "../tests/helpers/react-rsvp-fixture";

test.use({ viewport: { width: 390, height: 844 } });

test("several gallery photos upload in order and only the failed one is retried", async ({ page }, testInfo) => {
  const env = loadTestEnv();
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const actor = (await service.auth.admin.listUsers({ perPage: 1000 })).data.users.find((user) => user.email === env.TEST_ADMIN_EMAIL)!;
  const fixture = await seedReactRsvpProject(service, actor.id, "rosa-ceremonial");
  const photo = (name: string) => ({ name, mimeType: "image/webp", buffer: readFileSync("tests/fixtures/runtime/media/portrait-a.webp") });
  const stored = async () => (await service.from("project_assets").select("filename,display_order").eq("project_id", fixture.projectId).order("display_order")).data;
  try {
    expect((await service.from("project_entitlement_grants").insert({ project_id: fixture.projectId, entitlement: "gallery", source: "manual-grant" })).error).toBeNull();
    await service.from("project_onboarding_access").update({ current_step: "assets" }).eq("project_id", fixture.projectId);
    await page.goto(`/start/${fixture.onboardingToken}`);
    const next = page.getByRole("button", { name: "Continuar", exact: true });
    // Five chosen, but one place is kept for the main photo.
    await page.locator("#gallery-photo").setInputFiles(["1", "2", "3", "4", "5"].map((name) => photo(`foto-${name}.webp`)));
    await expect(page.getByText("tomamos las primeras 4")).toBeVisible();
    await expect(next).toBeDisabled();
    let requests = 0;
    await page.route("**/start/**", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      requests += 1;
      if (requests === 2) return route.abort("failed");
      await new Promise((resolve) => setTimeout(resolve, 400));
      return route.continue();
    });
    await page.getByLabel("Autorizo el uso de mis fotos en la invitación.").check();
    await expect(page.getByText("Subiendo…")).toHaveCount(1);
    await expect(page.getByText("En espera").first()).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("avance.png"), fullPage: true });
    await expect(next).toBeEnabled({ timeout: 15_000 });
    await expect(page.getByText("Se cortó la conexión", { exact: false })).toHaveCount(1);
    expect((await stored())?.map((asset) => asset.filename)).toEqual(["foto-1.webp", "foto-3.webp", "foto-4.webp"]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    await page.screenshot({ path: testInfo.outputPath("fallo.png"), fullPage: true });

    await page.getByRole("button", { name: "Reintentar" }).click();
    await expect(page.getByRole("button", { name: "Eliminar foto 4 de la galería" })).toBeVisible();
    expect(requests).toBe(5);
    expect(await stored()).toEqual(["1", "2", "3", "4"].map((name, index) => ({ filename: `foto-${name}.webp`, display_order: index })));
    await expect(page.getByRole("button", { name: "Agregar fotos" })).toHaveCount(0);
    await page.locator("#production-photo").setInputFiles(photo("principal.webp"));
    await expect(page.getByRole("button", { name: "Cambiar foto" })).toBeVisible();
    expect(await stored()).toHaveLength(5);
  } finally {
    await fixture.cleanup();
  }
});
