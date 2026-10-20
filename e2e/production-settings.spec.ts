import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { loadTestEnv } from "../tests/helpers/test-env";
import { loginAsAdmin } from "./helpers/auth";
import { buildOrderSnapshot } from "../src/lib/commercial/order";
import { hashOnboardingToken } from "../src/lib/onboarding/access";
import { rosaFixtureInput } from "../src/invitations/templates/rosa-ceremonial/v1/fixtures";

test.use({ actionTimeout: 10_000 });

test("operator configures, publishes and revises isolated Rosa A/B without a brief", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const env = loadTestEnv();
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const actor = (await service.auth.admin.listUsers()).data.users.find((u) => u.app_metadata.role === "admin")!;
  const publicPage = await browser.newPage();
  const records: Array<{ projectId: string; slug: string; eventId: string; mediaId: string }> = [];
  await loginAsAdmin(page);
  for (const reduced of [false, true]) {
    const source = rosaFixtureInput(reduced);
    const request = await service.from("service_requests").insert({
      public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`, idempotency_hash: hashOnboardingToken(crypto.randomUUID()),
      contact_name: "Synthetic operator pilot", contact_channel: "email", contact_value: "rosa@novi.test", event_type: "xv",
      consent_at: new Date().toISOString(), source: "e2e", status: "qualified", catalog_design_id: "rosa-ceremonial",
    }).select("id,updated_at").single();
    expect(request.error).toBeNull();
    const snapshot = buildOrderSnapshot({ eventName: source.event.name, catalogDesignId: "rosa-ceremonial", confirmedAddonIds: [], paymentMode: "full" });
    const confirmed = await service.rpc("confirm_base_invitation_request", { p_request_id: request.data!.id,
      p_event_name: source.event.name, p_catalog_design_id: "rosa-ceremonial", p_total: snapshot.agreedTotal,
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
    await publicPage.getByRole("radio", { name: reduced ? "No" : "Sí", exact: true }).check();
    if (!reduced) {
      for (const id of ["ceremonyVenue", "ceremonyAddress", "ceremonyTime"]) await publicPage.locator(`#${id}`).fill(String(source.correctedAnswers[id]));
    }
    for (const id of ["receptionVenue", "receptionAddress", "receptionTime"]) await publicPage.locator(`#${id}`).fill(String(source.correctedAnswers[id]));
    if (!reduced) await publicPage.locator("#receptionMapsUrl").fill(String(source.correctedAnswers.receptionMapsUrl));
    await publicPage.getByRole("button", { name: "Continuar", exact: true }).click();
    if (!reduced) {
      for (const id of ["xvHosts", "xvWelcome", "xvRsvpPhone", "xvRsvpDeadline"]) await publicPage.locator(`#${id}`).fill(String(source.correctedAnswers[id]));
      await publicPage.getByRole("radio", { name: "Lluvia de sobres", exact: false }).check();
      await publicPage.locator("#xvGiftDetails").fill(String(source.correctedAnswers.xvGiftDetails));
    }
    // The confirmed base contract requires WhatsApp during real onboarding,
    // even when the reduced renderer fixture omits it. Use a distinct synthetic contact.
    if (reduced) await publicPage.locator("#xvRsvpPhone").fill("+573005550002");
    await publicPage.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(publicPage.getByText("4 de 5")).toBeVisible();
    const filename = reduced ? "synthetic-b.png" : "synthetic-a.png";
    const bytes = readFileSync(`public/novi-assets/v1/${reduced ? "watercolor-wash" : "gardenia-corners"}.png`);
    await publicPage.locator("#production-photo").setInputFiles({ name: filename, mimeType: "image/png", buffer: bytes });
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
    await expect(page.getByRole("checkbox", { name: /Confirmo que Tul floral/ })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Paleta", exact: true })).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: "Tipografía", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Generar configuración", exact: true })).toBeDisabled();
    await page.getByRole("combobox", { name: "Fotografía", exact: true }).selectOption(mediaId);
    await page.getByRole("checkbox", { name: /Confirmo que Tul floral/ }).check();
    await page.getByRole("button", { name: "Confirmar diseño y guardar" }).click();
    await expect(page.getByText("Ajustes guardados.", { exact: false })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Fotografía", exact: true })).toBeEnabled();
    await page.getByRole("combobox", { name: "Fotografía", exact: true }).focus();
    await expect(page.getByRole("combobox", { name: "Fotografía", exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("combobox", { name: "Foco de la fotografía", exact: true })).toBeFocused();
    if (!reduced) {
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const panel = page.getByRole("group", { name: "Rosa ceremonial · Tul floral · v1" });
        await panel.evaluate((el) => el.scrollIntoView({ block: "center" }));
        expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        await panel.screenshot({ path: test.info().outputPath(`production-panel-${width}.png`) });
      }
    }
    await page.getByRole("button", { name: "Generar configuración", exact: true }).click();
    await expect(page.getByRole("button", { name: "Aprobar esta configuración" })).toBeVisible();
    const draft = (await service.from("events").select("runtime_draft").eq("id", eventId).single()).data!.runtime_draft;
    expect(draft.release).toEqual({ implementationKey: "rosa-ceremonial", version: 1 });
    expect(draft.assets[0].assetId).toBe(mediaId);
    expect(draft.design).toMatchObject({ palette: "rosa-malva", typography: "italianno-playfair" });
    expect((await service.from("project_briefs").select("project_id").eq("project_id", projectId)).data).toEqual([]);
    await publicPage.goto(`/admin/projects/${projectId}/runtime-preview`);
    await expect(publicPage.locator('main[data-release="rosa-ceremonial@1"]')).toHaveCount(0);
    const preview = await page.context().newPage();
    await preview.goto(`/admin/projects/${projectId}/runtime-preview`);
    await expect(preview.locator('main[data-release="rosa-ceremonial@1"]')).toBeVisible();
    await preview.close();
    await page.getByRole("button", { name: "Aprobar esta configuración" }).click();
    await expect(page.getByRole("button", { name: "Publicar configuración aprobada" })).toBeVisible();
    await page.getByRole("button", { name: "Publicar configuración aprobada" }).click();
    await expect(page.getByText("La configuración aprobada quedó publicada.", { exact: true })).toBeVisible();
    for (const width of [320, 390, 768, 1440]) {
      await publicPage.setViewportSize({ width, height: 900 });
      await publicPage.emulateMedia({ reducedMotion: "reduce" });
      await publicPage.goto(`/${project.slug}`);
      await expect(publicPage.locator('main[data-release="rosa-ceremonial@1"]')).toBeVisible();
      expect(await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(publicPage.getByRole("heading", { level: 1 })).toHaveText(draft.content.hero.protagonist);
      await expect(publicPage.getByRole("link", { name: "Confirmar por WhatsApp" })).toHaveCount(1);
      if (reduced) await expect(publicPage.getByRole("link", { name: "Confirmar por WhatsApp" })).toHaveAttribute("href", /573005550002/);
      await publicPage.screenshot({ path: test.info().outputPath(`rosa-${reduced ? "b" : "a"}-${width}.png`), fullPage: true });
    }
  }
  const [a, b] = records;
  const publicBefore = (await service.from("events").select("published_runtime").eq("id", a.eventId).single()).data!.published_runtime;
  const bBefore = (await service.from("events").select("published_runtime,runtime_approved_fingerprint").eq("id", b.eventId).single()).data!;
  await page.goto(`/admin/projects/${a.projectId}`);
  const stalePage = await page.context().newPage();
  await stalePage.goto(`/admin/projects/${a.projectId}`);
  await expect(stalePage.getByRole("combobox", { name: "Foco de la fotografía", exact: true })).toHaveValue("center");
  await page.getByRole("combobox", { name: "Foco de la fotografía", exact: true }).selectOption("top");
  await expect(page.getByRole("button", { name: "Generar nueva versión" })).toBeDisabled();
  await page.getByRole("button", { name: "Guardar fotografía y foco" }).click();
  await expect(page.getByRole("button", { name: "Regenerar configuración" })).toBeVisible();
  await stalePage.getByRole("combobox", { name: "Foco de la fotografía", exact: true }).selectOption("bottom");
  await stalePage.getByRole("button", { name: "Guardar fotografía y foco" }).click();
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
  expect(aAfter.design).toMatchObject({ palette: "rosa-malva", typography: "italianno-playfair", heroFocalPoint: "top" });
  expect(aAfter.provenance.sources.settings.revision).toBe(2);
  // Correct canonical facts through the existing editor and preserve the published document.
  await page.goto(`/admin/events/${a.eventId}/edit`);
  await page.locator("#receptionVenue").fill("Jardín corregido de los Encuentros");
  await page.getByRole("button", { name: "Guardar corrección" }).click();
  await expect(page.getByText("Corrección guardada ✓", { exact: true })).toBeVisible();
  expect((await service.from("events").select("published_runtime,runtime_approved_fingerprint").eq("id", a.eventId).single()).data)
    .toEqual({ published_runtime: aAfter, runtime_approved_fingerprint: null });
  await publicPage.goto(`/${a.slug}`);
  await expect(publicPage.getByRole("heading", { name: "Jardín corregido de los Encuentros", exact: true })).toHaveCount(0);
  await page.goto(`/admin/projects/${a.projectId}`);
  await page.getByRole("button", { name: "Regenerar configuración" }).click();
  await page.getByRole("button", { name: "Aprobar esta configuración" }).click();
  await page.getByRole("button", { name: "Publicar configuración aprobada" }).click();
  await expect(page.getByText("La configuración aprobada quedó publicada.", { exact: true })).toBeVisible();
  await publicPage.reload();
  await expect(publicPage.getByRole("heading", { name: "Jardín corregido de los Encuentros", exact: true })).toBeVisible();
  expect((await service.from("events").select("published_runtime,runtime_approved_fingerprint").eq("id", b.eventId).single()).data).toEqual(bBefore);
  await publicPage.close();
});
