import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { mkdirSync, writeFileSync } from "node:fs";
import { loadTestEnv } from "../tests/helpers/test-env";
import { seedReactRsvpProject } from "../tests/helpers/react-rsvp-fixture";
import { loginAsAdmin } from "./helpers/auth";

test("React releases integrate existing RSVP with paid lifecycle, privacy and responsive views", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const env = loadTestEnv();
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const auth = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const actor = (await auth.auth.signInWithPassword({ email: env.TEST_ADMIN_EMAIL, password: env.TEST_ADMIN_PASSWORD })).data.user!;
  const fixtures: Awaited<ReturnType<typeof seedReactRsvpProject>>[] = [];
  const guestPage = await browser.newPage();
  const evidence = test.info().outputPath("react-rsvp");
  mkdirSync(evidence, { recursive: true });
  const measurements: unknown[] = [];
  try {
    await loginAsAdmin(page);
    for (const design of ["rosa-ceremonial", "xv-romantico"] as const) {
      const fixture = await seedReactRsvpProject(service, actor.id, design);
      fixtures.push(fixture);
      await page.goto(`/admin/projects/${fixture.projectId}?tab=diseno`);
      await page.getByRole("checkbox", { name: `Confirmo que ${design === "rosa-ceremonial" ? "Tul floral" : "Jardín floral"} es la variante acordada del pedido.` }).check();
      await page.getByRole("button", { name: "Confirmar diseño y guardar" }).click();
      await expect(page.getByText("Ajustes guardados.", { exact: false })).toBeVisible();
      await expect(page.getByText("Servicios contratados que esta versión no ejecuta:", { exact: false })).toHaveCount(0);
      await page.getByRole("button", { name: "Generar configuración", exact: true }).click();
      await expect(page.getByRole("button", { name: "Aprobar esta configuración" })).toBeVisible();
      const draft = (await service.from("events").select("runtime_draft").eq("id", fixture.eventId).single()).data!.runtime_draft;
      expect(draft.capabilities.noviRsvp.payload.version).toBe(1);
      expect(draft.capabilities.whatsappRsvp).toBeUndefined();
      await page.goto(`/admin/projects/${fixture.projectId}/runtime-preview`);
      await expect(page.locator("[data-novi-rsvp]")).toContainText("Abre tu enlace personalizado");
      await page.goto(`/admin/projects/${fixture.projectId}?tab=diseno`);
      await page.getByRole("button", { name: "Aprobar esta configuración" }).click();
      await page.getByRole("button", { name: "Publicar configuración aprobada" }).click();
      await expect(page.getByText("La configuración aprobada quedó publicada.", { exact: true })).toBeVisible();
      const snapshot = (await service.from("events").select("published_runtime,runtime_published_fingerprint").eq("id", fixture.eventId).single()).data!;
      const encoded = JSON.stringify(snapshot);
      for (const value of [fixture.token, fixture.guestName, '"cupos"', '"status"']) expect(encoded).not.toContain(value);
      await guestPage.goto(`/${fixture.slug}`);
      await expect(guestPage.locator("[data-novi-rsvp]")).toContainText("Abre tu enlace personalizado");
      const html = await (await guestPage.request.get(`/${fixture.slug}`)).text();
      expect(html).not.toContain(fixture.token);
      expect(html).not.toContain(fixture.guestName);
      expect(html).not.toContain("Querida familia");
      expect(html).not.toContain("noindex");
      for (const token of ["invalid", "x".repeat(24)]) {
        await guestPage.goto(`/${fixture.slug}?invitacion=${token}`);
        await expect(guestPage.locator("[data-novi-rsvp]")).toContainText("No pudimos validar");
        await expect(guestPage.getByRole("button", { name: "Confirmar asistencia", exact: true })).toHaveCount(0);
      }
      await guestPage.goto(`/${fixture.slug}?invitacion=${fixture.token}&invitacion=${fixture.token}`);
      await expect(guestPage.locator("[data-novi-rsvp]")).toContainText("Abre tu enlace personalizado");
      await guestPage.goto(`/${fixture.slug}?invitacion=${fixture.token}`);
      // The cover greets the guest of the link, and the preview that people share does not.
      await expect(guestPage.getByText(`Querida familia sintética ${design}`, { exact: true })).toBeVisible();
      await expect(guestPage.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      for (const name of ["og:title", "og:description"]) expect(await guestPage.locator(`meta[property="${name}"]`).getAttribute("content")).not.toContain("sintética");
      const form = guestPage.locator("[data-novi-rsvp]");
      await expect(form).toContainText(fixture.guestName);
      await expect(form).toContainText(design === "rosa-ceremonial" ? "1 cupo para ti" : "3 cupos para ustedes");
      await expect(guestPage.getByRole("link", { name: "Confirmar por WhatsApp" })).toHaveCount(0);
      for (const width of [320, 390, 768, 1440]) {
        await guestPage.setViewportSize({ width, height: 900 });
        await form.scrollIntoViewIfNeeded();
        await guestPage.evaluate(() => document.fonts.ready);
        const metrics = await form.evaluate(el => ({ fits: document.documentElement.scrollWidth <= window.innerWidth, font: getComputedStyle(el).fontFamily, color: getComputedStyle(el).color, buttons: Array.from(el.querySelectorAll("button")).map(button => ({ height: button.getBoundingClientRect().height, width: button.getBoundingClientRect().width })) }));
        expect(metrics.fits).toBe(true);
        expect(metrics.buttons.every(button => button.height >= 44 && button.width <= width)).toBe(true);
        measurements.push({ design, width, ...metrics });
        await form.screenshot({ path: `${evidence}/${design}-pending-${width}.png` });
        await form.locator("..").screenshot({ path: `${evidence}/${design}-section-${width}.png` });
      }
      const confirm = guestPage.getByRole("button", { name: "Confirmar asistencia", exact: true });
      await confirm.focus(); await expect(confirm).toBeFocused();
      await guestPage.keyboard.press("Tab");
      await expect(guestPage.getByRole("button", { name: "No podré asistir" })).toBeFocused();
      // Failed writes remain retryable and cannot show a persisted success.
      await guestPage.route("**/rpc/submit_guest_rsvp", route => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "Synthetic failure" }) }));
      await confirm.click();
      await expect(form).toContainText("No fue posible guardar");
      await expect(confirm).toBeEnabled();
      await form.screenshot({ path: `${evidence}/${design}-save-error.png` });
      await guestPage.unroute("**/rpc/submit_guest_rsvp");
      let release!: () => void;
      const gate = new Promise<void>(resolve => { release = resolve; });
      let submits = 0;
      await guestPage.route("**/rpc/submit_guest_rsvp", async route => { submits++; await gate; await route.continue(); });
      await confirm.click();
      await expect(confirm).toBeDisabled();
      await expect(guestPage.getByRole("button", { name: "No podré asistir" })).toBeDisabled();
      await confirm.evaluate(button => { (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click(); });
      release();
      await expect(form).toContainText("Asistencia confirmada");
      expect(submits).toBe(1);
      await guestPage.unroute("**/rpc/submit_guest_rsvp");
      await form.screenshot({ path: `${evidence}/${design}-confirmed.png` });
      await guestPage.reload(); await expect(form).toContainText("Asistencia confirmada");
      await guestPage.getByRole("button", { name: "No podré asistir" }).press("Enter");
      await expect(form).toContainText("No asistirás");
      await guestPage.reload(); await expect(form).toContainText("No asistirás");
      await form.screenshot({ path: `${evidence}/${design}-declined.png` });
      // Read failure has an explicit retry using the same existing RPC.
      await guestPage.route("**/rpc/get_guest_rsvp_state", route => route.abort());
      await guestPage.reload();
      await expect(form.getByRole("button", { name: "Volver a intentar" })).toBeVisible();
      await guestPage.unroute("**/rpc/get_guest_rsvp_state");
      await form.getByRole("button", { name: "Volver a intentar" }).click();
      await expect(form).toContainText(fixture.guestName);
      // Regeneration keeps old publication until the reviewed replacement is published.
      await page.goto(`/admin/projects/${fixture.projectId}?tab=diseno`);
      await page.getByRole("button", { name: "Generar nueva versión", exact: true }).click();
      await expect(page.getByRole("button", { name: "Aprobar esta configuración" })).toBeVisible();
      expect((await service.from("events").select("published_runtime,runtime_published_fingerprint").eq("id", fixture.eventId).single()).data).toEqual(snapshot);
      await page.getByRole("button", { name: "Aprobar esta configuración" }).click();
      await page.getByRole("button", { name: "Publicar configuración aprobada" }).click();
      await expect(page.getByText("La configuración aprobada quedó publicada.", { exact: true })).toBeVisible();
      await guestPage.reload(); await expect(form).toContainText("No asistirás");
    }
    const [a, b] = fixtures;
    await guestPage.goto(`/${a.slug}?invitacion=${b.token}`);
    await expect(guestPage.locator("[data-novi-rsvp]")).toContainText("No pudimos validar");
    expect(await guestPage.content()).not.toContain(b.guestName);
    expect((await service.from("guests").select("status,cupos").eq("token", b.token).single()).data).toEqual({ status: "declined", cupos: 3 });
    const noJs = await browser.newContext({ javaScriptEnabled: false });
    const staticPage = await noJs.newPage(); await staticPage.goto(`/${a.slug}`);
    await expect(staticPage.locator("noscript")).toBeVisible();
    expect(await staticPage.locator("noscript").textContent()).toContain("Activa JavaScript");
    await noJs.close();
    writeFileSync(`${evidence}/measurements.json`, JSON.stringify(measurements, null, 2));
  } finally {
    await guestPage.close();
    for (const fixture of fixtures) await fixture.cleanup();
  }
});
