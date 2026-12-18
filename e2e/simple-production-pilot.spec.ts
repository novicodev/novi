import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { loadTestEnv } from "../tests/helpers/test-env";
import { seedReactRsvpProject } from "../tests/helpers/react-rsvp-fixture";
import { loginAsAdmin } from "./helpers/auth";

/**
 * Pilot journey (#368): paid Rosa ceremonial order → real onboarding with a hero
 * photo → Design panel → save draft → preview → publish → public page → RSVP →
 * correction → republish. Runs against the flag-on server (:3101, see
 * playwright.config.ts). Evidence lands in docs/qa/piloto-produccion-simple/.
 */
test.use({ baseURL: "http://127.0.0.1:3101" });

const EVIDENCE = "docs/qa/piloto-produccion-simple";
const PHOTO = "tests/fixtures/runtime/media/portrait-a.webp";
const PHONE = "+573001234567";
const next = (page: Page) => page.getByRole("button", { name: "Continuar", exact: true }).click();

for (const withNoviRsvp of [false, true]) {
  const label = withNoviRsvp ? "con-extra-rsvp-novi" : "sin-extra-whatsapp";
  test(`Rosa pilot journey ${withNoviRsvp ? "with the guest-management extra" : "without the extra (WhatsApp RSVP)"}`, async ({ page, browser }) => {
    test.setTimeout(240_000);
    mkdirSync(EVIDENCE, { recursive: true });
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const anon = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    const auth = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    const actor = (await auth.auth.signInWithPassword({ email: env.TEST_ADMIN_EMAIL, password: env.TEST_ADMIN_PASSWORD })).data.user!;
    // Paid order for a fictional XV client; onboarding answers are NOT pre-seeded.
    const fixture = await seedReactRsvpProject(service, actor.id, "rosa-ceremonial", withNoviRsvp, { seedAnswers: false });
    const consoleErrors: string[] = [];
    page.on("pageerror", (error) => consoleErrors.push(error.message));
    const measurements: unknown[] = [];
    const event = async () => (await service.from("events").select("status,form_answers,runtime_revision,runtime_draft_stale,runtime_draft,published_runtime").eq("id", fixture.eventId).single()).data!;
    const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    const shoot = async (name: string) => page.screenshot({ path: `${EVIDENCE}/${label}-${name}.png`, fullPage: true });
    try {
      // 1. Onboarding /start/[token] with the hero photo and consent.
      await page.setViewportSize({ width: 390, height: 900 });
      await page.goto(`/start/${fixture.onboardingToken}`);
      await page.locator("#xvDisplayName").fill("Valentina");
      await page.locator("#xvDate").fill("2027-03-20");
      await next(page);
      await page.getByRole("radio", { name: "Sí", exact: true }).check();
      await page.locator("#ceremonyVenue").fill("Capilla San José");
      await page.locator("#ceremonyAddress").fill("Calle 10 # 5-20");
      await page.locator("#ceremonyTime").fill("16:00");
      await page.locator("#ceremonyMapsUrl").fill("https://maps.google.com/?q=capilla");
      await page.locator("#receptionVenue").fill("Jardín Las Rosas");
      await page.locator("#receptionAddress").fill("Carrera 7 # 80-12");
      await page.locator("#receptionTime").fill("18:30");
      await page.locator("#receptionMapsUrl").fill("https://maps.google.com/?q=jardin");
      await next(page);
      await page.locator("#xvHosts").fill("Marta y Juan Pérez");
      await page.locator("#xvWelcome").fill("Será una alegría compartir contigo esta noche tan especial.");
      await page.locator("#xvRsvpDeadline").fill("2027-03-01");
      if (!withNoviRsvp) await page.locator("#xvRsvpPhone").fill(PHONE);
      await next(page);
      await page.locator("#production-photo").setInputFiles(PHOTO);
      await page.locator("#photo-description").fill("Valentina con vestido rosa en el jardín");
      await page.getByLabel("Autorizo su uso en la invitación.").check();
      await page.getByRole("button", { name: "Subir foto", exact: true }).click();
      await expect(page.getByText("portrait-a.webp · Principal")).toBeVisible();
      await next(page);
      await page.getByTestId("complete-onboarding").click();
      await expect(page.getByRole("heading", { name: /Información recibida|Brief recibido/ })).toBeVisible();
      const answered = await event();
      expect(answered.form_answers).toMatchObject({ xvDisplayName: "Valentina", ceremonyVenue: "Capilla San José", receptionVenue: "Jardín Las Rosas", ...(withNoviRsvp ? {} : { xvRsvpPhone: PHONE }) });
      const asset = (await service.from("project_assets").select("asset_intent,usage_consent_at,purpose,approved_alt").eq("project_id", fixture.projectId).single()).data!;
      expect(asset).toMatchObject({ asset_intent: "hero", purpose: "invitation" });
      expect(asset.usage_consent_at).not.toBeNull();

      // 2. Design panel: variant, photo, save. No generate/approve steps exist.
      await loginAsAdmin(page);
      await page.goto(`/admin/projects/${fixture.projectId}`);
      await expect(page.getByRole("heading", { name: "Diseño", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: /Generar (nueva versión|configuración)|Regenerar configuración|Aprobar esta configuración|Publicar configuración aprobada/ })).toHaveCount(0);
      await page.getByRole("checkbox", { name: "Confirmo que Tul floral es la variante acordada del pedido." }).check();
      await page.getByLabel("Fotografía").selectOption({ label: "portrait-a.webp" });
      await page.getByRole("button", { name: "Confirmar diseño y guardar" }).click();
      await expect(page.getByText("Ajustes guardados.", { exact: false })).toBeVisible();
      await page.getByRole("button", { name: "Guardar borrador" }).click();
      await expect(page.getByText("Borrador guardado (revisión", { exact: false })).toBeVisible();
      const saved = await event();
      expect(saved).toMatchObject({ runtime_draft_stale: false, published_runtime: null });
      expect(saved.status).not.toBe("published");
      expect((await page.request.get(`/${fixture.slug}`)).status()).toBe(404);

      // 3. Preview, then publish exactly that revision.
      await page.goto(`/admin/projects/${fixture.projectId}/runtime-preview`);
      const bar = page.getByTestId("publish-bar");
      await expect(bar).toContainText(`revisión ${saved.runtime_revision}`);
      await expect(page.locator('main[data-release="rosa-ceremonial@1"]')).toBeVisible();
      await bar.getByRole("button", { name: "Publicar esta versión" }).click();
      await expect(bar.getByText(/^Versión publicada\./)).toBeVisible();
      expect((await event()).status).toBe("published");

      // 4. Public page: no private paths, draft unreadable to anon.
      const guestContext = await browser.newContext({ baseURL: "http://127.0.0.1:3101" });
      const guest = await guestContext.newPage();
      guest.on("pageerror", (error) => consoleErrors.push(error.message));
      const html = await (await guest.request.get(`/${fixture.slug}`)).text();
      expect(html).not.toContain("project-assets");
      expect(html).not.toContain(fixture.onboardingToken);
      const draftRead = await anon.from("events").select("runtime_draft").eq("id", fixture.eventId);
      expect(draftRead.error !== null || (draftRead.data ?? []).length === 0).toBe(true);
      for (const width of [390, 1440]) {
        await guest.setViewportSize({ width, height: 900 });
        await guest.goto(`/${fixture.slug}`);
        await guest.evaluate(() => document.fonts.ready);
        await expect(guest.locator('main[data-release="rosa-ceremonial@1"]')).toBeVisible();
        await expect(guest.locator("img[alt]").first()).toHaveAttribute("src", /\/object\/public\/runtime-assets\//);
        const media = await guest.locator("img[alt]").first().evaluate((img) => ({ naturalWidth: (img as HTMLImageElement).naturalWidth, complete: (img as HTMLImageElement).complete }));
        expect(media.naturalWidth).toBeGreaterThan(100);
        const fits = await guest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
        expect(fits).toBe(true);
        measurements.push({ width, fits, ...media });
        await guest.screenshot({ path: `${EVIDENCE}/${label}-publica-${width}.png`, fullPage: true });
      }
      await guest.setViewportSize({ width: 390, height: 900 });

      // 5. RSVP.
      await guest.goto(`/${fixture.slug}`);
      if (!withNoviRsvp) {
        const link = guest.getByRole("link", { name: "Confirmar por WhatsApp" });
        await expect(link).toHaveCount(1);
        const href = (await link.getAttribute("href"))!;
        expect(href).toMatch(/^https:\/\/wa\.me\/573001234567\?text=.+/);
        const eventName = (await service.from("events").select("name").eq("id", fixture.eventId).single()).data!.name;
        expect(decodeURIComponent(href.split("?text=")[1])).toContain(`Quiero confirmar mi asistencia a ${eventName}.`);
        await expect(guest.locator("[data-novi-rsvp]")).toHaveCount(0);
      } else {
        await expect(guest.getByRole("link", { name: "Confirmar por WhatsApp" })).toHaveCount(0);
        // Admin mints the guest; the response shows up in admin and /organizer.
        await page.goto(`/admin/events/${fixture.eventId}/guests`);
        await page.getByLabel("Invitados (uno por línea)").fill("Familia Gómez; 1; fam");
        await page.getByRole("button", { name: "Crear invitados" }).click();
        await expect(page.getByText("Familia Gómez", { exact: true })).toBeVisible();
        const minted = (await service.from("guests").select("token,name").eq("slug", fixture.slug).eq("name", "Familia Gómez").single()).data!;
        await page.goto(`/admin/projects/${fixture.projectId}`);
        await page.getByRole("button", { name: "Crear acceso" }).click();
        const credentials = page.locator("code.font-semibold");
        await expect(credentials).toHaveCount(2);
        const organizerUser = (await credentials.nth(0).textContent())!.trim();
        const organizerPassword = (await credentials.nth(1).textContent())!.trim();

        await guest.goto(`/${fixture.slug}?invitacion=${minted.token}`);
        const form = guest.locator("[data-novi-rsvp]");
        await expect(form).toContainText("Familia Gómez");
        await guest.getByRole("button", { name: "Confirmar asistencia", exact: true }).click();
        await expect(form).toContainText("Asistencia confirmada");
        await form.screenshot({ path: `${EVIDENCE}/${label}-rsvp-confirmado-390.png` });
        // A token that belongs to another slug is rejected.
        const other = await seedReactRsvpProject(service, actor.id, "rosa-ceremonial", true);
        try {
          await guest.goto(`/${fixture.slug}?invitacion=${other.token}`);
          await expect(guest.locator("[data-novi-rsvp]")).toContainText("No pudimos validar");
          expect(await guest.content()).not.toContain(other.guestName);
        } finally {
          await other.cleanup();
        }
        await page.goto(`/admin/events/${fixture.eventId}/guests`);
        await expect(page.getByText("Confirmados: 1", { exact: true })).toBeVisible();
        const organizer = await (await browser.newContext({ baseURL: "http://127.0.0.1:3101" })).newPage();
        await organizer.goto("/organizer");
        await organizer.getByLabel("Usuario", { exact: true }).fill(organizerUser);
        await organizer.getByLabel("Contraseña", { exact: true }).fill(organizerPassword);
        await organizer.getByRole("button", { name: "Entrar", exact: true }).click();
        const card = organizer.getByRole("article", { name: "Invitado: Familia Gómez", exact: true });
        await expect(card).toBeVisible();
        await expect(card).toContainText(/Confirmó|Confirmad/);
        await organizer.screenshot({ path: `${EVIDENCE}/${label}-organizer-390.png`, fullPage: true });
        await organizer.context().close();
      }

      // 6. Correction: public stays on the old version until republished.
      const before = await (await guest.request.get(`/${fixture.slug}`)).text();
      expect(before).toContain("Capilla San José");
      expect((await service.from("events").update({ form_answers: { ...answered.form_answers, ceremonyVenue: "Catedral Metropolitana" } }).eq("id", fixture.eventId)).error).toBeNull();
      const stale = await (await guest.request.get(`/${fixture.slug}`)).text();
      expect(stale).toContain("Capilla San José");
      expect(stale).not.toContain("Catedral Metropolitana");
      await page.goto(`/admin/projects/${fixture.projectId}`);
      await page.getByRole("button", { name: "Guardar borrador" }).click();
      await expect(page.getByText("Borrador guardado (revisión", { exact: false })).toBeVisible();
      const stillOld = await (await guest.request.get(`/${fixture.slug}`)).text();
      expect(stillOld).toContain("Capilla San José");
      await page.goto(`/admin/projects/${fixture.projectId}/runtime-preview`);
      await expect(bar.getByRole("alert")).toHaveCount(0);
      await bar.getByRole("button", { name: "Publicar esta versión" }).click();
      await expect(bar.getByText(/^Versión publicada\./)).toBeVisible();
      const row = await event();
      const after = await (await guest.request.get(`/${fixture.slug}`)).text();
      expect(after).toContain("Catedral Metropolitana");
      expect(after).not.toContain("project-assets");
      expect(consoleErrors).toEqual([]);
      void shoot;
      writeFileSync(`${EVIDENCE}/${label}-medidas.json`, JSON.stringify({ variant: label, revision: (await event()).runtime_revision, publicPages: measurements, photoBytes: readFileSync(PHOTO).length }, null, 2));
      await guestContext.close();
    } finally {
      const account = (await service.from("organizer_accounts").select("id,user_id").eq("slug", fixture.slug).maybeSingle()).data;
      if (account) {
        await service.from("organizer_accounts").delete().eq("id", account.id);
        await service.auth.admin.deleteUser(account.user_id);
      }
      await fixture.cleanup();
    }
  });
}
