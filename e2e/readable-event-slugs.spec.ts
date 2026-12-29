import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { loginAsAdmin } from "./helpers/auth";
import { hashOnboardingToken } from "../src/lib/onboarding/access";

test.use({ channel: "chromium" });
for (const width of [390, 1440]) {
  test(`reviews a readable slug before conversion at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const tag = crypto.randomUUID().slice(0, 8);
    const base = `celebracion-${tag}`;
    const old = await service.from("events").insert({ name: "Evento ya existente", slug: base, type: "event" }).select("id").single();
    expect(old.error).toBeNull();
    const request = await service.from("service_requests").insert({
      public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
      idempotency_hash: hashOnboardingToken(crypto.randomUUID()), contact_name: "Contacto de prueba",
      contact_channel: "email", contact_value: "slugs@novi.test", event_type: "xv",
      consent_at: new Date().toISOString(), source: "e2e", status: "qualified", catalog_design_id: "rosa-ceremonial",
    }).select("id").single();
    expect(request.error).toBeNull();
    let project: { id: string; order_id: string; customer_id: string } | null = null;
    try {
      await loginAsAdmin(page);
      await page.goto(`/admin/requests/${request.data!.id}`);
      const name = page.getByRole("textbox", { name: "Nombre del evento", exact: true });
      const slug = page.getByRole("textbox", { name: "Dirección de la invitación", exact: true });
      await name.fill("XV de Miléidy");
      await expect(page.getByText("invitanovi.com/xv-de-mileidy", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Cambiar dirección" }).click();
      await expect(slug).toHaveValue("xv-de-mileidy");
      await slug.fill("organizer");
      await page.getByLabel("Versión", { exact: true }).selectOption("ornamental");
      await page.getByRole("button", { name: "Confirmar pedido", exact: true }).click();
      await expect(slug).toBeFocused();
      await expect(slug).toHaveAttribute("aria-invalid", "true");
      await page.getByRole("button", { name: "Usar nombre del evento" }).click();
      await expect(slug).toHaveCount(0);
      await page.getByRole("button", { name: "Cambiar dirección" }).click();
      await expect(slug).toHaveValue("xv-de-mileidy");
      await slug.fill(base);
      await name.fill("XV de Miléidy y José");
      await expect(slug).toHaveValue(base);
      await expect(slug).toHaveAttribute("aria-invalid", "false");
      await slug.focus();
      await slug.press("Tab");
      await expect(page.getByRole("button", { name: "Usar nombre del evento" })).toBeFocused();
      await slug.focus();
      await page.screenshot({ path: testInfo.outputPath(`review-${width}.png`), fullPage: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.getByRole("button", { name: "Confirmar pedido", exact: true }).click();
      await expect(page.getByRole("link", { name: "Abrir pedido", exact: true })).toBeVisible();
      await expect(page.getByText(`La dirección /${base} ya estaba en uso, por eso cambió.`)).toBeVisible();
      const converted = await service.from("service_requests").select("project_id").eq("id", request.data!.id).single();
      const row = await service.from("projects").select("id,slug,order_id,customer_id").eq("id", converted.data!.project_id).single();
      project = row.data;
      expect(row.data?.slug).toBe(`${base}-2`);
      expect((await service.from("events").select("slug").eq("id", old.data!.id).single()).data?.slug).toBe(base);
      await page.getByRole("link", { name: "Abrir pedido", exact: true }).click();
      await expect(page.getByRole("banner").or(page.locator("header")).getByText(`/${base}-2`, { exact: true })).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath(`confirmed-${width}.png`), fullPage: true });
    } finally {
      if (!project) {
        const converted = await service.from("service_requests").select("project_id").eq("id", request.data!.id).single();
        if (converted.data?.project_id) project = (await service.from("projects").select("id,order_id,customer_id").eq("id", converted.data.project_id).single()).data;
      }
      await service.from("service_requests").delete().eq("id", request.data!.id);
      if (project) {
        await service.from("projects").delete().eq("id", project.id);
        await service.from("orders").delete().eq("id", project.order_id);
        await service.from("customers").delete().eq("id", project.customer_id);
      }
      await service.from("events").delete().eq("id", old.data!.id);
    }
  });
}
