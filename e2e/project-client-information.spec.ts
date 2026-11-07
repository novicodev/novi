import { expect, test } from "@playwright/test";
import { serviceClient } from "../tests/integration/helpers";
import { createFixtureProject } from "../tests/integration/project-fixtures";
import { loginAsAdmin } from "./helpers/auth";

test.use({ channel: "chromium" });
for (const flow of ["legacy", "catalog"] as const) {
  test(`${flow}: read client information, open original and navigate to correction`, async ({ page }, testInfo) => {
    const db = serviceClient();
    const project = await createFixtureProject(db, `information72-${flow}`);
    const refs = await db.from("projects").select("order_id,customer_id").eq("id", project.id).single();
    const id = crypto.randomUUID();
    const path = `projects/${project.id}/assets/${id}.png`;
    const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cLp8AAAAASUVORK5CYII=", "base64");
    try {
      if (flow === "catalog") expect((await db.from("projects").update({ onboarding_flow: "catalog-production-v1", project_mode: "shared-runtime", catalog_design_id: "rosa-ceremonial", template_id: null }).eq("id", project.id)).error).toBeNull();
      const answers = flow === "catalog" ? { xvDisplayName: "Persona sintética", hasReligiousCeremony: "no", xvDressCode: "formal" } : { celebrant: "Dato histórico", guestCount: "120", oldQuestion: "Respuesta histórica" };
      const event = await db.from("events").insert({ project_id: project.id, slug: project.slug, name: "Información sintética", type: "xv", template: "basic-event-v1", form_answers: answers }).select("id").single();
      expect(event.error).toBeNull();
      expect((await db.storage.from("project-assets").upload(path, bytes, { contentType: "image/png" })).error).toBeNull();
      expect((await db.from("project_assets").insert({ id, project_id: project.id, storage_path: path, filename: "original-sintetico.png", mime_type: "image/png", byte_size: bytes.length, purpose: "reference" })).error).toBeNull();
      expect((await page.request.get(`/api/admin/projects/${project.id}/assets/${id}`)).status()).toBe(403);
      await loginAsAdmin(page);
      await page.goto(`/admin/projects/${project.id}`);
      await page.getByRole("button", { name: "Contenido", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Información del cliente" })).toBeVisible();
      await expect(page.getByText(flow === "legacy" ? "Respuesta histórica" : "Persona sintética", { exact: true })).toBeVisible();
      await expect(page.getByText("Sin brief histórico registrado.", { exact: false })).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath(`${flow}-information-desktop.png`), fullPage: true });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: testInfo.outputPath(`${flow}-information-mobile.png`), fullPage: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.getByRole("button", { name: "Archivos & Actividad" }).click();
      await expect(page.getByRole("listitem").getByText("Solo referencia", { exact: true })).toBeVisible();
      const image = page.getByRole("img", { name: "original-sintetico.png" });
      await expect(image).toBeVisible();
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      const popupPromise = page.waitForEvent("popup");
      await page.getByRole("link", { name: "Abrir original", exact: true }).click();
      const popup = await popupPromise;
      await expect(popup).toHaveURL(/storage\/v1\/object\/sign/);
      await popup.close();
      const download = await page.request.get(`/api/admin/projects/${project.id}/assets/${id}?download=1`);
      expect(download.ok()).toBe(true);
      expect(Buffer.from(await download.body())).toEqual(bytes);
      await page.getByRole("button", { name: "Contenido", exact: true }).click();
      await page.getByRole("link", { name: "Corregir información", exact: true }).focus();
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("correction-panel")).toBeVisible();
      const after = await db.from("events").select("form_answers").eq("id", event.data!.id).single();
      expect(after.data!.form_answers).toEqual(answers);
    } finally {
      await db.storage.from("project-assets").remove([path]);
      await db.from("project_assets").delete().eq("project_id", project.id);
      await db.from("events").delete().eq("project_id", project.id);
      await db.from("projects").delete().eq("id", project.id);
      await db.from("orders").delete().eq("id", refs.data!.order_id);
      await db.from("customers").delete().eq("id", refs.data!.customer_id);
    }
  });
}
