import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { syntheticAstroOrder } from "../tests/helpers/commercial-fixtures";
import { hashOnboardingToken } from "../src/lib/onboarding/access";
test.use({ channel: "chromium" });

for (const width of [390, 1440]) {
  test(`a couple completes the wedding form at ${width}px`, async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 900 });
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const runId = crypto.randomUUID();
    const token = runId.replaceAll("-", "").repeat(2);
    const design = "jardin-encantado";
    const extras = width === 1440;
    const addons = extras ? ["music" as const, "photo-gallery" as const] : [];
    const ids: { request?: string; project?: string; order?: string; customer?: string } = {};
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const fill = async (values: Record<string, string>) => { for (const [id, value] of Object.entries(values)) await page.locator(`#${id}`).fill(value); };
    const next = () => page.getByRole("button", { name: "Continuar", exact: true }).click();
    const shot = async (name: string) => { await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: testInfo.outputPath(`boda-${name}-${width}.png`), fullPage: true }); };
    try {
      const request = await service.from("service_requests").insert({ public_ref: `sol-${runId.replaceAll("-", "").slice(0, 12)}`, idempotency_hash: hashOnboardingToken(token), contact_name: "Laura", contact_channel: "email", contact_value: `wedding-${runId}@novi.test`, event_type: "boda", status: "qualified", consent_at: new Date().toISOString(), source: "e2e", catalog_design_id: design }).select("id,updated_at").single();
      expect(request.error).toBeNull(); ids.request = request.data!.id;
      const admin = (await service.auth.admin.listUsers({ perPage: 1000 })).data.users.find((user) => user.email === env.TEST_ADMIN_EMAIL)!;
      const snapshot = syntheticAstroOrder({ eventName: "Boda Laura y Andrés", catalogDesignId: design, confirmedAddonIds: addons, paymentMode: "full" });
      const confirmed = await service.rpc("confirm_base_invitation_request", { p_request_id: ids.request, p_event_name: "Boda Laura y Andrés", p_catalog_design_id: design, p_total: snapshot.agreedTotal, p_deposit: snapshot.payment.amount, p_confirmed_addons: addons, p_commercial_snapshot: snapshot, p_expected_updated_at: request.data!.updated_at, p_actor_user_id: admin.id });
      expect(confirmed.error).toBeNull(); ids.project = confirmed.data.project_id;
      const project = await service.from("projects").select("order_id, customer_id").eq("id", ids.project!).single();
      ids.order = project.data!.order_id; ids.customer = project.data!.customer_id;
      expect((await service.from("project_payments").insert({ project_id: ids.project, amount: snapshot.payment.amount, payment_type: "deposit", method: "other", status: "confirmed", paid_at: new Date().toISOString(), source: "gateway", provider: "local-fixture", external_id: runId })).error).toBeNull();
      const order = await service.from("orders").select("updated_at").eq("id", ids.order!).single();
      expect((await service.rpc("activate_paid_onboarding", { p_project_id: ids.project, p_expected_updated_at: order.data!.updated_at, p_token_hash: hashOnboardingToken(token), p_actor_user_id: admin.id })).error).toBeNull();

      await page.goto(`/start/${token}`);
      await expect(page.getByText("1 de 6")).toBeVisible();
      await expect(page.getByRole("heading", { name: "La pareja" })).toBeVisible();
      await fill({ coupleNames: "Laura y Andrés", date: "2027-06-19" });
      await shot("1-datos"); await next();

      await expect(page.getByText("2 de 6")).toBeVisible();
      await expect(page.locator("#ceremonyVenue")).toHaveCount(0);
      if (!extras) {
        await page.getByRole("radio", { name: "Solo habrá recepción", exact: true }).check();
        await expect(page.locator("#ceremonyVenue")).toHaveCount(0);
      }
      await page.getByRole("radio", { name: extras ? "Civil" : "Religiosa", exact: true }).check();
      await fill({ ceremonyVenue: "Capilla San José", ceremonyAddress: "Calle 10 # 5-20", ceremonyTime: "15:00", ceremonyMapsUrl: "https://maps.google.com/?q=capilla", location: "Hacienda Las Rosas", address: "Km 4 vía La Calera", time: "17:00", mapsUrl: "https://maps.app.goo.gl/Sintetico1" });
      await shot("2-celebracion"); await next();

      await expect(page.getByText("3 de 6")).toBeVisible();
      await fill({ message: "Nos casamos y queremos que estés ahí.", hosts: "Marta y Juan, Rosa y Pedro", coupleStory: "Nos conocimos en la universidad, en una clase a la que ninguno quería ir." });
      await expect(page.locator("#musicInfo")).toHaveCount(extras ? 1 : 0);
      if (extras) await fill({ musicInfo: "Una canción de prueba" });
      await shot("3-mensaje"); await next();

      await expect(page.getByText("4 de 6")).toBeVisible();
      await next();
      await expect(page.locator("#rsvpPhone")).toBeFocused();
      await page.getByRole("radio", { name: /^Formal/ }).check();
      await page.getByRole("radiogroup", { name: /colores reservados/ }).getByRole("radio", { name: "Sí", exact: true }).check();
      await page.getByRole("button", { name: "Blanco", exact: true }).click();
      await page.getByRole("radio", { name: /Lista de regalos/ }).check();
      await fill({ giftRegistryUrl: "https://tienda.example/lista/laura-y-andres", rsvpPhone: "300 123 4567", rsvpDeadline: "2027-06-01" });
      await page.getByRole("radio", { name: "Solo adultos", exact: true }).check();
      await expect(page.getByText("quinceañera")).toHaveCount(0);
      await shot("4-invitados"); await next();

      await expect(page.getByText("5 de 6")).toBeVisible();
      await expect(page.getByTestId("gallery-photos")).toHaveCount(extras ? 1 : 0);
      await next();
      await expect(page.getByText("6 de 6")).toBeVisible();
      const review = page.getByTestId("private-review-screen");
      for (const text of ["Laura y Andrés", "Capilla San José", "Hacienda Las Rosas", "Solo adultos", "Lista de regalos", "+57 300 123 4567"]) await expect(review).toContainText(text);
      await shot("6-revision");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.getByTestId("complete-onboarding").click();
      await expect(page.getByRole("heading", { name: /Información recibida/ })).toBeVisible();

      const event = await service.from("events").select("form_answers,date,time,location,invitation_config").eq("project_id", ids.project!).single();
      expect(event.data!.form_answers).toMatchObject({ ceremonyType: extras ? "civil" : "religious", ceremonyVenue: "Capilla San José", location: "Hacienda Las Rosas", children: "adults_only", giftRegistryUrl: "https://tienda.example/lista/laura-y-andres", rsvpPhone: "+57 300 123 4567" });
      expect(event.data!.location).toBe("Hacienda Las Rosas");
      expect((event.data!.invitation_config as { rsvp: unknown }).rsvp).toMatchObject({ enabled: true, channel: "whatsapp", whatsappNumber: "+57 300 123 4567", deadline: "2027-06-01" });
      expect(errors).toEqual([]);
    } finally {
      if (ids.project) for (const table of ["project_onboarding_access", "events"]) await service.from(table).delete().eq("project_id", ids.project);
      if (ids.request) await service.from("service_requests").delete().eq("id", ids.request);
      if (ids.project) await service.from("projects").delete().eq("id", ids.project);
      if (ids.order) await service.from("orders").delete().eq("id", ids.order);
      if (ids.customer) await service.from("customers").delete().eq("id", ids.customer);
    }
  });
}
