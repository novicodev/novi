import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { seedReactRsvpProject } from "../tests/helpers/react-rsvp-fixture";
import { loginAsAdmin } from "./helpers/auth";

/** Vercel answers 413 above this size before the app runs; `next start` has no such cap. */
const VERCEL_BODY_LIMIT = 4.5 * 1024 * 1024;

/** Noise compresses badly, like a detailed phone photo. */
async function heavyPhoto(page: Page) {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 3000; canvas.height = 2000;
    const context = canvas.getContext("2d")!;
    const pixels = context.createImageData(canvas.width, canvas.height);
    for (let offset = 0; offset < pixels.data.length; offset += 65536) crypto.getRandomValues(pixels.data.subarray(offset, offset + 65536));
    for (let alpha = 3; alpha < pixels.data.length; alpha += 4) pixels.data[alpha] = 255;
    context.putImageData(pixels, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.95).split(",")[1];
  });
  return Buffer.from(base64, "base64");
}

test("a heavy phone photo and receipt are reduced below the hosting limit", async ({ page }) => {
  test.setTimeout(90_000);
  const env = loadTestEnv();
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const auth = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const actor = (await auth.auth.signInWithPassword({ email: env.TEST_ADMIN_EMAIL, password: env.TEST_ADMIN_PASSWORD })).data.user!;
  const fixture = await seedReactRsvpProject(service, actor.id, "rosa-ceremonial");
  await page.route("**/*", (route) => (route.request().postDataBuffer()?.length ?? 0) > VERCEL_BODY_LIMIT
    ? route.fulfill({ status: 413, contentType: "text/plain", body: "FUNCTION_PAYLOAD_TOO_LARGE" }) : route.fallback());
  try {
    await service.from("project_onboarding_access").update({ current_step: "assets" }).eq("project_id", fixture.projectId);
    await page.goto(`/start/${fixture.onboardingToken}`);
    const photo = await heavyPhoto(page);
    expect(photo.length).toBeGreaterThan(VERCEL_BODY_LIMIT);
    await page.locator("#production-photo").setInputFiles({ name: "IMG_2041.jpeg", mimeType: "image/jpeg", buffer: photo });
    await page.locator("#photo-description").fill("Foto del celular");
    await page.getByLabel("Autorizo su uso en la invitación.").check();
    await page.getByRole("button", { name: "Subir foto", exact: true }).click();
    await expect(page.getByText("IMG_2041.jpg · Principal")).toBeVisible({ timeout: 20_000 });

    await loginAsAdmin(page);
    await page.goto(`/admin/projects/${fixture.projectId}?tab=pagos`);
    await page.getByRole("button", { name: "Registrar pago", exact: true }).click();
    await page.locator("#payment-amount").fill("1.000");
    await page.locator("#payment-receipt").setInputFiles({ name: "recibo.jpeg", mimeType: "image/jpeg", buffer: photo });
    await page.getByRole("button", { name: "Guardar pago", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Pago registrado correctamente" })).toBeVisible({ timeout: 20_000 });

    const assets = (await service.from("project_assets").select("filename,mime_type,byte_size").eq("project_id", fixture.projectId).order("filename")).data!;
    expect(assets.map((asset) => asset.filename)).toEqual(["IMG_2041.jpg", "recibo.jpg"]);
    for (const asset of assets) expect(asset.byte_size).toBeLessThan(VERCEL_BODY_LIMIT);
  } finally {
    await fixture.cleanup();
  }
});
