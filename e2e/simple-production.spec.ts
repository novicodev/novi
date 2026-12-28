import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { seedReactRsvpProject } from "../tests/helpers/react-rsvp-fixture";
import { rosaFixtureInput } from "../src/invitations/templates/rosa-ceremonial/v1/fixtures";
import { loginAsAdmin } from "./helpers/auth";

// Same production build as the other specs, served with NOVI_SIMPLE_PRODUCTION=1 (playwright.config.ts).
test.use({ baseURL: "http://127.0.0.1:3101" });

for (const width of [390, 1440]) {
  test(`Rosa goes from saved settings to a published previewed revision at ${width}px`, async ({ page, browser }) => {
    test.setTimeout(150_000);
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const auth = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    const actor = (await auth.auth.signInWithPassword({ email: env.TEST_ADMIN_EMAIL, password: env.TEST_ADMIN_PASSWORD })).data.user!;
    const fixture = await seedReactRsvpProject(service, actor.id, "rosa-ceremonial", false);
    const consoleErrors: string[] = [];
    page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });
    page.on("pageerror", (error) => consoleErrors.push(error.message));
    const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    const eventRow = async () => (await service.from("events").select("runtime_revision,runtime_draft_stale,status,published_runtime").eq("id", fixture.eventId).single()).data!;
    try {
      await page.setViewportSize({ width, height: 900 });
      await loginAsAdmin(page);

      // 1. Design panel replaces the generate/approve controls.
      await page.goto(`/admin/projects/${fixture.projectId}?tab=diseno`);
      await expect(page.getByRole("heading", { name: "Diseño", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: /Generar (nueva versión|configuración)|Regenerar configuración|Aprobar esta configuración|Publicar configuración aprobada/ })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Guardar borrador" })).toBeDisabled();
      await page.getByRole("checkbox", { name: "Confirmo que Tul floral es la variante acordada del pedido." }).check();
      await page.getByRole("button", { name: "Confirmar diseño y guardar" }).click();
      await expect(page.getByText("Ajustes guardados.", { exact: true })).toBeVisible();
      expect(await noOverflow()).toBe(true);

      // 2. Saving the settings also saves the draft (#408): private, nothing public yet.
      await expect(page.getByText("Borrador guardado (revisión", { exact: false })).toBeVisible();
      const saved = await eventRow();
      expect(saved).toMatchObject({ runtime_draft_stale: false, status: expect.not.stringMatching(/^published$/), published_runtime: null });
      expect((await page.request.get(`/${fixture.slug}`)).status()).toBe(404);

      // 3. The same tab previews that revision (#377); anonymous visitors get 404.
      const bar = page.getByTestId("publish-bar");
      const preview = page.frameLocator('iframe[title^="Vista previa de la revisión"]');
      const release = 'main[data-release="rosa-ceremonial@1"]';
      await expect(bar).toContainText(`revisión ${saved.runtime_revision}`);
      await expect(bar.getByRole("alert")).toHaveCount(0);
      await expect(preview.locator(release)).toBeVisible();
      expect(await noOverflow()).toBe(true);
      const anonymous = await (await browser.newContext({ baseURL: "http://127.0.0.1:3101" })).newPage();
      for (const path of ["runtime-preview", `runtime-preview/embed?revision=${saved.runtime_revision}`]) {
        expect((await anonymous.goto(`/admin/projects/${fixture.projectId}/${path}`))?.status()).toBe(404);
      }
      await anonymous.context().close();

      // 4. The source changes after the preview: publishing from the open tab is refused.
      expect((await service.from("events").update({ form_answers: { ...rosaFixtureInput().correctedAnswers, xvDisplayName: "Lucía Isabel" } }).eq("id", fixture.eventId)).error).toBeNull();
      await bar.getByRole("button", { name: "Publicar esta versión" }).click();
      await expect(bar.getByRole("alert").last()).toContainText("El borrador cambió desde la vista previa");
      await expect(bar.getByRole("alert").first()).toContainText("desactualizado");
      expect((await eventRow()).published_runtime).toBeNull();

      // 5. Save again and publish exactly that revision, without leaving the tab.
      await page.getByRole("button", { name: "Guardar borrador" }).click();
      // The first save's message is still on screen, so wait for the bar to drop the stale notice.
      await expect(bar.getByRole("alert")).toHaveCount(0);
      const fresh = await eventRow();
      expect(fresh.runtime_draft_stale).toBe(false);
      await expect(bar).toContainText(`revisión ${fresh.runtime_revision}`);
      await expect(preview.locator(release)).toContainText("Lucía Isabel");
      await bar.getByRole("button", { name: "Publicar esta versión" }).click();
      await expect(bar.getByText("Versión publicada.")).toBeVisible();
      expect(new URL(page.url()).search).toBe("?tab=diseno");
      expect((await eventRow()).status).toBe("published");
      await expect(page.locator("[data-next-action]")).toHaveText("Ver invitación");

      // The link shared by WhatsApp shows whose celebration it is, never the demo or a client's photo.
      const shared = await (await page.request.get(`/${fixture.slug}?invitacion=token-de-muestra`)).text();
      const tag = (name: string) => shared.match(new RegExp(`<meta property="og:${name}" content="([^"]*)"`))?.[1] ?? "";
      expect(tag("title")).toContain("Lucía Isabel");
      expect(tag("description")).toMatch(/^[A-ZÁÉ][a-záé]+ \d{1,2} de [a-z]+ de \d{4} · \S/);
      expect(tag("url")).toBe(`https://invitanovi.com/${fixture.slug}`);
      expect(tag("image")).toBe("https://invitanovi.com/brand/compartir/invitaciones/novi.jpg");
      expect((await page.request.get("/brand/compartir/invitaciones/novi.jpg")).headers()["content-type"]).toBe("image/jpeg");

      // 6. A correction after publishing shows in the header of any tab.
      expect((await service.from("events").update({ form_answers: { ...rosaFixtureInput().correctedAnswers, xvDisplayName: "Lucía Inés" } }).eq("id", fixture.eventId)).error).toBeNull();
      await page.goto(`/admin/projects/${fixture.projectId}`);
      await expect(page.getByText("Cambios sin publicar", { exact: true })).toBeVisible();
      await expect(page.locator("[data-next-action]")).toHaveText("Revisar y publicar cambios");
      await page.goto(`/${fixture.slug}`);
      await expect(page.locator('main[data-release="rosa-ceremonial@1"]')).toBeVisible();
      expect(await noOverflow()).toBe(true);
      expect(consoleErrors).toEqual([]);
    } finally {
      await fixture.cleanup();
    }
  });
}
