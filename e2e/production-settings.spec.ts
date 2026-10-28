import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { loadTestEnv } from "../tests/helpers/test-env";
import { loginAsAdmin } from "./helpers/auth";
import { buildOrderSnapshot } from "../src/lib/commercial/order";
import { hashOnboardingToken } from "../src/lib/onboarding/access";
import { xvRomanticoFixtureInput } from "../src/invitations/templates/xv-romantico/v1/fixtures";
import { rosaFixtureInput } from "../src/invitations/templates/rosa-ceremonial/v1/fixtures";

test.use({ actionTimeout: 10_000 });

for (const { design, address } of [{ design: "rosa-ceremonial", address: true }, { design: "xv-romantico", address: true }, { design: "xv-romantico", address: false }] as const) {
const romantic = design === "xv-romantico";
const variant = romantic ? "Jardín floral" : "Tul floral";
const palette = romantic ? "rosa-marfil" : "rosa-malva";
const releaseSelector = `main[data-release="${design}@1"]`;
test(`operator configures, publishes and revises isolated ${design} A/B without a brief${address ? "" : " and without pickup address"}`, async ({ page, browser }) => {
  test.setTimeout(180_000);
  const env = loadTestEnv();
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const actorClient = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const actorResult = await actorClient.auth.signInWithPassword({ email: env.TEST_ADMIN_EMAIL, password: env.TEST_ADMIN_PASSWORD });
  expect(actorResult.error).toBeNull();
  const actor = actorResult.data.user!;
  const publicPage = await browser.newPage();
  const records: Array<{ projectId: string; slug: string; eventId: string; mediaId: string }> = [];
  await loginAsAdmin(page);
  for (const reduced of [false, true]) {
    const source = romantic ? xvRomanticoFixtureInput(reduced) : rosaFixtureInput(reduced);
    if (!address) delete source.correctedAnswers.transportAddress;
    const request = await service.from("service_requests").insert({
      public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`, idempotency_hash: hashOnboardingToken(crypto.randomUUID()),
      contact_name: "Synthetic operator pilot", contact_channel: "email", contact_value: "rosa@novi.test", event_type: "xv",
      consent_at: new Date().toISOString(), source: "e2e", status: "qualified", catalog_design_id: design,
    }).select("id,updated_at").single();
    expect(request.error).toBeNull();
    const snapshot = buildOrderSnapshot({ eventName: source.event.name, catalogDesignId: design, confirmedAddonIds: [], paymentMode: "full" });
    const confirmed = await service.rpc("confirm_base_invitation_request", { p_request_id: request.data!.id,
      p_event_name: source.event.name, p_catalog_design_id: design, p_total: snapshot.agreedTotal,
      p_deposit: snapshot.payment.amount, p_confirmed_addons: [], p_expected_updated_at: request.data!.updated_at,
      p_actor_user_id: actor.id, p_commercial_snapshot: snapshot });
    expect(confirmed.error).toBeNull();
    const projectId = confirmed.data.project_id as string;
    const eventId = confirmed.data.event_id as string;
    expect((await service.from("project_payments").insert({ project_id: projectId, amount: snapshot.agreedTotal, payment_type: "deposit", method: "other", status: "confirmed", paid_at: new Date().toISOString(), source: "gateway", provider: "local-fixture", external_id: crypto.randomUUID() })).error).toBeNull();
    const token = crypto.randomUUID().replaceAll("-", "").repeat(2);
    const project = (await service.from("projects").select("slug,order_id").eq("id", projectId).single()).data!;
    const order = (await service.from("orders").select("updated_at").eq("id", project.order_id).single()).data!;
    expect((await service.rpc("activate_paid_onboarding", { p_project_id: projectId, p_expected_updated_at: order.updated_at,
      p_token_hash: hashOnboardingToken(token), p_actor_user_id: actor.id })).error).toBeNull();
    // One contiguous capture -> workspace -> public journey, with no seeded draft/answers.
    await publicPage.goto(`/start/${token}`);
    await publicPage.locator("#xvDisplayName").fill(String(source.correctedAnswers.xvDisplayName));
    await publicPage.locator("#xvDate").fill(String(source.correctedAnswers.xvDate));
    await publicPage.getByRole("button", { name: "Continuar", exact: true }).click();
    await publicPage.getByRole("radiogroup", { name: "¿Habrá ceremonia religiosa?" }).getByRole("radio", { name: source.correctedAnswers.hasReligiousCeremony === "yes" ? "Sí" : "No", exact: true }).check();
    if (source.correctedAnswers.hasReligiousCeremony === "yes") {
      for (const id of ["ceremonyVenue", "ceremonyAddress", "ceremonyTime"]) await publicPage.locator(`#${id}`).fill(String(source.correctedAnswers[id]));
    }
    for (const id of ["receptionVenue", "receptionAddress", "receptionTime"]) await publicPage.locator(`#${id}`).fill(String(source.correctedAnswers[id]));
    if (!reduced) await publicPage.locator("#receptionMapsUrl").fill(String(source.correctedAnswers.receptionMapsUrl));
    if (!romantic) await expect(publicPage.locator('[data-onboarding-section="xv-celebration"]').getByRole("radiogroup", { name: "¿Habrá transporte organizado?" })).toHaveCount(0);
    if (romantic && !reduced) {
      await publicPage.getByRole("radiogroup", { name: "¿Habrá transporte organizado?" }).getByRole("radio", { name: "Sí", exact: true }).check();
      for (const id of ["transportMeetingPoint", "transportAddress", "transportMapsUrl", "transportDepartureDate", "transportDepartureTime", "transportInstructions"]) {
        if (source.correctedAnswers[id] !== undefined) await publicPage.locator(`#${id}`).fill(String(source.correctedAnswers[id]));
      }
      await publicPage.locator("#transportMapsUrl").fill("https://example.test/maps");
      await publicPage.getByRole("button", { name: "Continuar", exact: true }).click();
      await expect(publicPage.getByText("Usa un enlace de Google Maps https válido", { exact: true })).toBeVisible();
      await publicPage.locator("#transportMapsUrl").fill(String(source.correctedAnswers.transportMapsUrl));
    }
    await publicPage.getByRole("button", { name: "Continuar", exact: true }).click();
    if (romantic && !reduced) {
      await expect(publicPage.locator("#xvHosts")).toBeVisible();
      await publicPage.reload();
      await expect(publicPage.locator("#xvHosts")).toBeVisible();
      await publicPage.getByRole("button", { name: "Volver", exact: true }).click();
      await expect(publicPage.locator("#transportMeetingPoint")).toHaveValue("Plaza de las Acacias");
      await expect(publicPage.locator("#transportAddress")).toHaveValue(address ? String(source.correctedAnswers.transportAddress) : "");
      await publicPage.getByRole("button", { name: "Continuar", exact: true }).click();
      const saved = (await service.from("events").select("form_answers").eq("id", eventId).single()).data!.form_answers;
      expect(saved.transportMapsUrl).toBe(source.correctedAnswers.transportMapsUrl);
      expect(saved.transportAddress).toBe(address ? source.correctedAnswers.transportAddress : undefined);
    }
    if (!reduced) {
      for (const id of ["xvHosts", "xvWelcome", "xvRsvpPhone", "xvRsvpDeadline"]) await publicPage.locator(`#${id}`).fill(String(source.correctedAnswers[id]));
      if (romantic) {
        await publicPage.getByRole("radiogroup", { name: "Código de vestimenta" }).getByRole("radio", { name: /^Formal/ }).check();
        await publicPage.locator("#xvDressCodeNotes").fill(String(source.correctedAnswers.xvDressCodeNotes));
      }
      await publicPage.getByRole("radio", { name: "Lluvia de sobres", exact: false }).check();
      await publicPage.locator("#xvGiftDetails").fill(String(source.correctedAnswers.xvGiftDetails));
    }
    // The confirmed base contract requires WhatsApp during real onboarding,
    // even when the reduced renderer fixture omits it. Use a distinct synthetic contact.
    if (reduced) await publicPage.locator("#xvRsvpPhone").fill("+573005550002");
    await publicPage.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(publicPage.getByText("4 de 5")).toBeVisible();
    const filename = romantic ? `synthetic-${reduced ? "b" : "a"}.webp` : reduced ? "synthetic-b.png" : "synthetic-a.png";
    const bytes = readFileSync(romantic ? `tests/fixtures/runtime/media/portrait-${reduced ? "b" : "a"}.webp` : `public/novi-assets/v1/${reduced ? "watercolor-wash" : "gardenia-corners"}.png`);
    await publicPage.locator("#production-photo").setInputFiles({ name: filename, mimeType: romantic ? "image/webp" : "image/png", buffer: bytes });
    await publicPage.locator("#photo-description").fill(reduced ? "Estudio sintético B" : "Arte sintético A");
    await publicPage.getByLabel("Autorizo su uso en la invitación.").check();
    await publicPage.getByRole("button", { name: "Subir foto", exact: true }).click();
    await expect(publicPage.getByText(`${filename} · Principal`)).toBeVisible();
    await publicPage.getByRole("button", { name: "Continuar", exact: true }).click();
    await publicPage.getByTestId("complete-onboarding").click();
    await expect(publicPage.getByRole("heading", { name: /Información recibida|Brief recibido/ })).toBeVisible();
    const mediaRows = await service.from("project_assets").select("id").eq("project_id", projectId).eq("asset_intent", "hero").single();
    expect(mediaRows.error).toBeNull();
    const mediaId = mediaRows.data!.id;
    records.push({ projectId, eventId, slug: project.slug, mediaId });
    await page.goto(`/admin/projects/${projectId}`);
    await expect(page.getByRole("checkbox", { name: `Confirmo que ${variant} es la variante acordada del pedido.` })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Paleta", exact: true })).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: "Tipografía", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Generar configuración", exact: true })).toBeDisabled();
    await page.getByRole("combobox", { name: "Fotografía", exact: true }).selectOption(mediaId);
    await page.getByRole("combobox", { name: "Cuenta regresiva", exact: true }).selectOption(reduced ? "classic" : "editorial");
    await page.getByRole("checkbox", { name: `Confirmo que ${variant} es la variante acordada del pedido.` }).check();
    await page.getByRole("button", { name: "Confirmar diseño y guardar" }).click();
    await expect(page.getByText("Ajustes guardados.", { exact: false })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Fotografía", exact: true })).toBeEnabled();
    await page.getByRole("combobox", { name: "Fotografía", exact: true }).focus();
    await expect(page.getByRole("combobox", { name: "Fotografía", exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("combobox", { name: "Foco de la fotografía", exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("combobox", { name: "Cuenta regresiva", exact: true })).toBeFocused();
    await page.getByRole("combobox", { name: "Cuenta regresiva", exact: true }).selectOption(reduced ? "editorial" : "classic");
    await expect(page.getByText("Hay ajustes sin guardar.", { exact: false })).toBeVisible();
    await expect(page.getByText("Ajustes guardados.", { exact: false })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Generar configuración", exact: true })).toBeDisabled();
    await page.getByRole("combobox", { name: "Cuenta regresiva", exact: true }).selectOption(reduced ? "classic" : "editorial");
    if (!reduced) {
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const panel = page.getByRole("group", { name: romantic ? "XV romántico · Jardín floral · v1" : "Rosa ceremonial · Tul floral · v1" });
        await panel.evaluate((el) => el.scrollIntoView({ block: "center" }));
        expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        await panel.screenshot({ path: test.info().outputPath(`production-panel-${width}.png`) });
      }
    }
    await page.getByRole("button", { name: "Generar configuración", exact: true }).click();
    await expect(page.getByRole("button", { name: "Aprobar esta configuración" })).toBeVisible();
    const draft = (await service.from("events").select("runtime_draft").eq("id", eventId).single()).data!.runtime_draft;
    expect(draft.release).toEqual({ implementationKey: design, version: 1 });
    expect(draft.assets[0].assetId).toBe(mediaId);
    if (romantic && !reduced) {
      expect(draft.content.transport.meetingPoint.address).toBe(address ? source.correctedAnswers.transportAddress : undefined);
    }
    expect(draft.design).toMatchObject({ palette, typography: "italianno-playfair", countdownVariant: reduced ? "classic" : "editorial" });
    expect((await service.from("project_briefs").select("project_id").eq("project_id", projectId)).data).toEqual([]);
    await publicPage.goto(`/admin/projects/${projectId}/runtime-preview`);
    await expect(publicPage.locator(releaseSelector)).toHaveCount(0);
    const preview = await page.context().newPage();
    await preview.goto(`/admin/projects/${projectId}/runtime-preview`);
    await expect(preview.locator(releaseSelector)).toBeVisible();
    if (reduced) await expect(preview.locator('[aria-label="Tiempo hasta la celebración"]')).not.toHaveAttribute("data-variant");
    else await expect(preview.locator('[aria-label="Tiempo hasta la celebración"]')).toHaveAttribute("data-variant", "editorial");
    if (romantic) {
      await expect(preview.locator('[data-beat="transport"]')).toHaveCount(reduced ? 0 : 1);
      if (!reduced) expect(await preview.locator('[data-beat="transport"]').innerText()).toContain("Plaza de las Acacias");
    }
    await preview.close();
    await page.getByRole("button", { name: "Aprobar esta configuración" }).click();
    await expect(page.getByRole("button", { name: "Publicar configuración aprobada" })).toBeVisible();
    await page.getByRole("button", { name: "Publicar configuración aprobada" }).click();
    await expect(page.getByText("La configuración aprobada quedó publicada.", { exact: true })).toBeVisible();
    for (const width of [320, 390, 768, 1440]) {
      await publicPage.setViewportSize({ width, height: 900 });
      await publicPage.emulateMedia({ reducedMotion: "reduce" });
      await publicPage.goto(`/${project.slug}`);
      await expect(publicPage.locator(releaseSelector)).toBeVisible();
      if (reduced) await expect(publicPage.locator('[aria-label="Tiempo hasta la celebración"]')).not.toHaveAttribute("data-variant");
      else await expect(publicPage.locator('[aria-label="Tiempo hasta la celebración"]')).toHaveAttribute("data-variant", "editorial");
      expect(await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(publicPage.getByRole("heading", { level: 1 })).toHaveText(draft.content.hero.protagonist);
      await expect(publicPage.getByRole("link", { name: "Confirmar por WhatsApp" })).toHaveCount(1);
      if (reduced) await expect(publicPage.getByRole("link", { name: "Confirmar por WhatsApp" })).toHaveAttribute("href", /573005550002/);
      if (romantic) {
        await expect(publicPage.locator('[data-beat="dress-code"]')).toHaveCount(reduced ? 0 : 1);
        await expect(publicPage.locator('[data-beat="transport"]')).toHaveCount(reduced ? 0 : 1);
        if (!reduced) {
          await expect(publicPage.getByRole("heading", { name: "Plaza de las Acacias" })).toBeVisible();
          await expect(publicPage.locator('[data-beat="transport"] p').filter({ hasText: "Calle de muestra 5" })).toHaveCount(address ? 1 : 0);
          expect(await publicPage.locator('[data-beat="transport"] p').evaluateAll((nodes) => nodes.every((node) => Boolean(node.textContent?.trim())))).toBe(true);
          if (!address && width === 390) await publicPage.locator('[data-beat="transport"]').screenshot({ path: test.info().outputPath("transport-without-address-390.png") });
        }
        await expect(publicPage.locator('[data-beat="portrait"] img')).toHaveAttribute("src", /object\/public\/runtime-assets/);
      }
      await publicPage.evaluate(() => document.fonts.ready);
      if (romantic) {
        await publicPage.locator('[data-beat="portrait"]').scrollIntoViewIfNeeded();
        await expect.poll(() => publicPage.locator('[data-beat="portrait"] img').evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(100);
        await publicPage.locator('[data-beat="portrait"] img').evaluate(async (img) => { await (img as HTMLImageElement).decode(); });
        await publicPage.evaluate(() => scrollTo(0, 0));
        for (const link of await publicPage.getByRole("link").all()) {
          await publicPage.keyboard.press("Tab");
          await expect(link).toBeFocused();
          expect(await link.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
        }
        expect(await publicPage.locator('[data-beat="date"]').evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
        await publicPage.evaluate(() => scrollTo(0, 0));
        await publicPage.evaluate(() => (document.activeElement as HTMLElement)?.blur());
      }
      await publicPage.screenshot({ path: test.info().outputPath(`${design}-${reduced ? "b" : "a"}-${width}.png`), fullPage: true });
    }
  }
  if (romantic) {
    const noJs = await browser.newContext({ javaScriptEnabled: false });
    const staticPage = await noJs.newPage();
    await staticPage.goto(`/${records[1].slug}`);
    await expect(staticPage.getByRole("heading", { level: 1 })).toHaveText("María Alejandra de los Ángeles");
    await expect(staticPage.locator('[data-beat="transport"], [data-beat="gifts"], [data-beat="welcome"]')).toHaveCount(0);
    await noJs.close();
    await publicPage.route("**/invitation-releases/**", (route) => route.abort());
    await publicPage.route("**/storage/v1/object/public/**", (route) => route.abort());
    await publicPage.goto(`/${records[0].slug}`);
    await expect(publicPage.getByRole("heading", { name: "Plaza de las Acacias" })).toBeVisible();
    await expect(publicPage.getByRole("heading", { level: 1 })).toHaveText("Lucía");
    await publicPage.screenshot({ path: test.info().outputPath("xv-romantico-fallback.png"), fullPage: true });
    await publicPage.unrouteAll({ behavior: "wait" });
  }
  const [a, b] = records;
  const publicBefore = (await service.from("events").select("published_runtime").eq("id", a.eventId).single()).data!.published_runtime;
  const bBefore = (await service.from("events").select("published_runtime,runtime_approved_fingerprint").eq("id", b.eventId).single()).data!;
  await page.goto(`/admin/projects/${a.projectId}`);
  const stalePage = await page.context().newPage();
  await stalePage.goto(`/admin/projects/${a.projectId}`);
  await expect(stalePage.getByRole("combobox", { name: "Foco de la fotografía", exact: true })).toHaveValue("center");
  await expect(page.getByRole("combobox", { name: "Cuenta regresiva", exact: true })).toHaveValue("editorial");
  await page.getByRole("combobox", { name: "Cuenta regresiva", exact: true }).selectOption("classic");
  await page.getByRole("combobox", { name: "Foco de la fotografía", exact: true }).selectOption("top");
  await expect(page.getByRole("button", { name: "Generar nueva versión" })).toBeDisabled();
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByRole("button", { name: "Regenerar configuración" })).toBeVisible();
  await stalePage.getByRole("combobox", { name: "Foco de la fotografía", exact: true }).selectOption("bottom");
  await stalePage.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(stalePage.getByText("Los ajustes cambiaron.", { exact: false })).toBeVisible();
  await expect(stalePage.getByRole("button", { name: "Recargar proyecto" })).toBeVisible();
  await stalePage.close();
  expect((await service.from("events").select("published_runtime,runtime_approved_fingerprint").eq("id", a.eventId).single()).data).toEqual({ published_runtime: publicBefore, runtime_approved_fingerprint: null });
  await page.getByRole("button", { name: "Regenerar configuración" }).click();
  await page.getByRole("button", { name: "Aprobar esta configuración" }).click();
  await page.getByRole("button", { name: "Publicar configuración aprobada" }).click();
  await expect(page.getByText("La configuración aprobada quedó publicada.", { exact: true })).toBeVisible();
  expect((await service.from("events").select("published_runtime,runtime_approved_fingerprint").eq("id", b.eventId).single()).data).toEqual(bBefore);
  const aAfter = (await service.from("events").select("published_runtime").eq("id", a.eventId).single()).data!.published_runtime;
  expect(aAfter.design).toMatchObject({ palette, typography: "italianno-playfair", heroFocalPoint: "top", countdownVariant: "classic" });
  expect(aAfter.provenance.sources.settings.revision).toBe(2);
  // Correct canonical facts through the existing editor and preserve the published document.
  await page.goto(`/admin/events/${a.eventId}/edit`);
  await page.locator("#receptionVenue").fill("Jardín corregido de los Encuentros");
  if (romantic) {
    await expect(page.locator("#transportAddress")).toHaveValue(address ? "Calle de muestra 5, Medellín" : "");
    await page.locator("#transportAddress").fill(address ? "" : "Avenida corregida de prueba");
    await page.locator("#transportDepartureTime").fill("16:30");
  } else await expect(page.locator("#transportMeetingPoint")).toHaveCount(0);
  await page.getByRole("button", { name: "Guardar corrección" }).click();
  await expect(page.getByText("Corrección guardada ✓", { exact: true })).toBeVisible();
  expect((await service.from("events").select("published_runtime,runtime_approved_fingerprint").eq("id", a.eventId).single()).data)
    .toEqual({ published_runtime: aAfter, runtime_approved_fingerprint: null });
  await publicPage.goto(`/${a.slug}`);
  await expect(publicPage.getByRole("heading", { name: "Jardín corregido de los Encuentros", exact: true, level: 2 })).toHaveCount(0);
  await page.goto(`/admin/projects/${a.projectId}`);
  await page.getByRole("button", { name: "Regenerar configuración" }).click();
  await page.getByRole("button", { name: "Aprobar esta configuración" }).click();
  await page.getByRole("button", { name: "Publicar configuración aprobada" }).click();
  await expect(page.getByText("La configuración aprobada quedó publicada.", { exact: true })).toBeVisible();
  await publicPage.reload();
  await expect(publicPage.getByRole("heading", { name: "Jardín corregido de los Encuentros", exact: true, level: 2 })).toBeVisible();
  expect((await service.from("events").select("published_runtime,runtime_approved_fingerprint").eq("id", b.eventId).single()).data).toEqual(bBefore);
  if (romantic) {
    const revised = (await service.from("events").select("published_runtime,form_answers").eq("id", a.eventId).single()).data!;
    expect(revised.form_answers.transportDepartureTime).toBe("16:30");
    expect(revised.published_runtime.content.transport.departureAt).toContain("T16:30:00-05:00");
    expect(revised.published_runtime.content.transport.meetingPoint.address).toBe(address ? undefined : "Avenida corregida de prueba");
    await page.goto(`/admin/events/${a.eventId}/edit`);
    await page.getByRole("radiogroup", { name: "¿Habrá transporte organizado?" }).getByRole("radio", { name: "No", exact: true }).check();
    await page.getByRole("button", { name: "Guardar corrección" }).click();
    await expect(page.getByText("Corrección guardada ✓", { exact: true })).toBeVisible();
    const disabled = (await service.from("events").select("published_runtime,form_answers").eq("id", a.eventId).single()).data!;
    expect(disabled.form_answers.hasOrganizedTransport).toBe("no");
    expect(disabled.form_answers.transportMeetingPoint).toBeUndefined();
    expect(disabled.published_runtime).toEqual(revised.published_runtime);
    await page.goto(`/admin/projects/${a.projectId}`);
    await page.getByRole("button", { name: "Regenerar configuración" }).click();
    await expect(page.getByRole("button", { name: "Aprobar esta configuración" })).toBeVisible();
    expect((await service.from("events").select("runtime_draft").eq("id", a.eventId).single()).data!.runtime_draft.content.transport).toBeUndefined();
    await page.getByRole("button", { name: "Aprobar esta configuración" }).click();
    await page.getByRole("button", { name: "Publicar configuración aprobada" }).click();
    await expect(page.getByText("La configuración aprobada quedó publicada.", { exact: true })).toBeVisible();
    await publicPage.reload();
    await expect(publicPage.locator('[data-beat="transport"]')).toHaveCount(0);
    expect((await service.from("events").select("published_runtime,runtime_approved_fingerprint").eq("id", b.eventId).single()).data).toEqual(bBefore);
  }
  await publicPage.close();
});

}
