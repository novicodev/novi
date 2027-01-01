import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { hashOnboardingToken } from "../src/lib/onboarding/access";
import { syntheticNoviOrder } from "../tests/helpers/commercial-fixtures";
import { loadTestEnv } from "../tests/helpers/test-env";
import { loginAsAdmin } from "./helpers/auth";

// The simple production flow, as in production (playwright.config.ts).
test.use({ channel: "chromium", baseURL: "http://127.0.0.1:3101" });

for (const { design, label } of [{ design: "olivo", label: "Olivo" }, { design: "azahar", label: "Azahar" }] as const) test(`an ${label} order goes from the couple's form to the published wedding invitation`, async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const env = loadTestEnv(), carved = design === "azahar", name = "Boda Laura y Andrés";
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const runId = crypto.randomUUID(), token = runId.replaceAll("-", "").repeat(2);
  const ids: { request?: string; project?: string; order?: string; customer?: string } = {};
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const fill = async (values: Record<string, string>) => { for (const [id, value] of Object.entries(values)) await page.locator(`#${id}`).fill(value); };
  const next = () => page.getByRole("button", { name: "Continuar", exact: true }).click();
  try {
    const request = await service.from("service_requests").insert({ public_ref: `sol-${runId.replaceAll("-", "").slice(0, 12)}`, idempotency_hash: hashOnboardingToken(token), contact_name: "Laura", contact_channel: "email", contact_value: `boda-${runId}@novi.test`, event_type: "boda", status: "qualified", consent_at: new Date().toISOString(), source: "e2e", catalog_design_id: design }).select("id,updated_at").single();
    expect(request.error).toBeNull(); ids.request = request.data!.id;
    const admin = (await service.auth.admin.listUsers({ perPage: 1000 })).data.users.find((user) => user.email === env.TEST_ADMIN_EMAIL)!;
    const snapshot = syntheticNoviOrder({ eventName: name, catalogDesignId: design, confirmedAddonIds: [], paymentMode: "full" });
    const confirmed = await service.rpc("confirm_base_invitation_request", { p_request_id: ids.request, p_event_name: name, p_catalog_design_id: design, p_total: snapshot.agreedTotal, p_deposit: snapshot.payment.amount, p_confirmed_addons: [], p_commercial_snapshot: snapshot, p_expected_updated_at: request.data!.updated_at, p_actor_user_id: admin.id });
    expect(confirmed.error).toBeNull(); ids.project = confirmed.data.project_id;
    const project = await service.from("projects").select("order_id,customer_id,slug").eq("id", ids.project!).single(), slug = project.data!.slug as string;
    ids.order = project.data!.order_id; ids.customer = project.data!.customer_id;
    expect((await service.from("project_payments").insert({ project_id: ids.project, amount: snapshot.payment.amount, payment_type: "deposit", method: "other", status: "confirmed", paid_at: new Date().toISOString(), source: "gateway", provider: "local-fixture", external_id: runId })).error).toBeNull();
    const order = await service.from("orders").select("updated_at").eq("id", ids.order!).single();
    expect((await service.rpc("activate_paid_onboarding", { p_project_id: ids.project, p_expected_updated_at: order.data!.updated_at, p_token_hash: hashOnboardingToken(token), p_actor_user_id: admin.id })).error).toBeNull();

    // 1. The couple fills in the wedding form.
    await page.goto(`/start/${token}`);
    await expect(page.getByTestId("selected-catalog-design")).toContainText(label);
    await fill({ coupleNames: "Laura y Andrés", date: "2027-06-19" }); await next();
    await page.getByRole("radio", { name: "Religiosa", exact: true }).check();
    await fill({ ceremonyVenue: "Capilla San José", ceremonyAddress: "Calle 10 # 5-20", ceremonyTime: "15:00", ceremonyMapsUrl: "https://maps.google.com/?q=capilla", location: "Hacienda Las Rosas", address: "Km 4 vía La Calera", time: "17:00", mapsUrl: "https://maps.google.com/?q=hacienda" }); await next();
    await fill({ message: "Nos casamos y queremos que estés ahí.", hosts: "Marta y Juan, Rosa y Pedro", coupleStory: "Nos conocimos en la universidad." });
    // Only a design that carves the figures of their story asks for them.
    const figures = page.getByRole("group", { name: "¿Qué figuras cuentan su historia?" });
    await expect(figures).toHaveCount(carved ? 1 : 0);
    if (carved) {
      for (const figure of ["Playa", "Perro"]) await figures.getByRole("button", { name: figure, exact: true }).click();
      await fill({ storyPhrase_beach: "Palomino, donde nos conocimos" });
    }
    await next();
    await expect(page.getByText("4 de 6")).toBeVisible();
    await page.getByRole("radio", { name: /^Formal/ }).check();
    await page.getByRole("radio", { name: /Lista de regalos/ }).check();
    await fill({ giftRegistryUrl: "https://tienda.example/lista/laura-y-andres", rsvpPhone: "300 123 4567", rsvpDeadline: "2027-06-01" });
    await page.getByRole("radio", { name: "Solo adultos", exact: true }).check(); await next();
    await expect(page.getByText("5 de 6")).toBeVisible(); await next();
    await page.getByTestId("complete-onboarding").click();
    await expect(page.getByRole("heading", { name: /Información recibida/ })).toBeVisible();

    // 2. The draft is already waiting in the order: it only has to be looked at and published.
    await expect.poll(async () => (await service.from("events").select("runtime_draft").eq("project_id", ids.project!).single()).data?.runtime_draft?.release).toEqual({ implementationKey: design, version: 1 });
    expect((await page.request.get(`/${slug}`)).status()).toBe(404);
    await loginAsAdmin(page);
    await page.goto(`/admin/projects/${ids.project}?tab=diseno`);
    await expect(page.frameLocator('iframe[title^="Vista previa de la revisión"]').locator(`main[data-release="${design}@1"]`)).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`${design}-pedido.png`) });
    await page.getByTestId("publish-bar").getByRole("button", { name: "Publicar esta versión" }).click();
    await expect(page.getByText("Versión publicada.")).toBeVisible();

    // 3. What a guest opens.
    const shared = await (await page.request.get(`/${slug}`)).text();
    const tag = (property: string) => shared.match(new RegExp(`<meta property="og:${property}" content="([^"]*)"`))?.[1] ?? "";
    expect(tag("title")).toBe(name);
    expect(tag("description")).toMatch(/^Sábado 19 de junio de 2027 · \S/);
    expect(tag("image")).toBe(`https://invitanovi.com/brand/compartir/invitaciones/${design}.jpg`);
    await page.goto(`/${slug}`);
    const main = page.locator(`main[data-release="${design}@1"]`);
    for (const fact of ["Laura y Andrés", "Nos conocimos en la universidad.", "Capilla San José", "Hacienda Las Rosas", "Formal", "sin niños", ...(carved ? ["Palomino, donde nos conocimos", "Perro"] : [])]) await expect(main).toContainText(fact);
    await expect(main.locator('a[href^="https://maps.google.com/"]')).toHaveCount(2);
    await expect(main.locator('a[href="https://tienda.example/lista/laura-y-andres"]')).toHaveCount(1);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: testInfo.outputPath(`${design}-portada.png`) });
    await page.locator('[data-scene="rsvp"]').scrollIntoViewIfNeeded();
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    // The jump to the end mounts the scene, which hides the field for a moment: what is written then is lost.
    const field = page.locator('[data-scene="rsvp"] input').first();
    await expect(async () => { await field.fill("Camila"); await expect(field).toHaveValue("Camila", { timeout: 500 }); }).toPass();
    // Only the address is read: nothing is sent.
    await page.context().route(/wa\.me|whatsapp/, (route) => route.abort());
    const [popup] = await Promise.all([page.context().waitForEvent("request", (sent) => /wa\.me|whatsapp/.test(sent.url())), page.getByText("Sí, ahí estaré").first().click()]);
    expect(popup.url()).toContain("573001234567");
    expect(decodeURIComponent(popup.url()).replaceAll("+", " ")).toContain("Camila");
    await page.waitForTimeout(3000);
    await page.screenshot({ path: testInfo.outputPath(`${design}-confirmada.png`) });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  } finally {
    if (ids.project) for (const table of ["project_onboarding_access", "events"]) await service.from(table).delete().eq("project_id", ids.project);
    if (ids.request) await service.from("service_requests").delete().eq("id", ids.request);
    if (ids.project) await service.from("projects").delete().eq("id", ids.project);
    if (ids.order) await service.from("orders").delete().eq("id", ids.order);
    if (ids.customer) await service.from("customers").delete().eq("id", ids.customer);
  }
});
