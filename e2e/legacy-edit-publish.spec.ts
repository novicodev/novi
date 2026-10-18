import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { buildPublishableConfig } from "../tests/helpers/invitation-fixtures";
import { loginAsAdmin } from "./helpers/auth";
import { makeRunId, eventTitle } from "./helpers/naming";

for (const template of ["basic-event-v1", "editorial-calida-v1"]) {
  test(`existing ${template} event can still be edited and published`, async ({ page }) => {
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const title = eventTitle(makeRunId(), template);
    const config = buildPublishableConfig(title);
    config.event.date = null;
    config.hero.title = "";
    const created = await service.from("events").insert({ name: title, slug: config.event.slug, type: "event", template, status: "draft", draft_config: config }).select("id").single();
    expect(created.error).toBeNull();
    try {
      await loginAsAdmin(page);
      await page.goto(`/admin/events/${created.data!.id}/edit`);
      await expect(page.getByTestId("editor-shell")).toBeVisible();
      const publish = page.getByRole("button", { name: "Publicar" });
      await expect(publish).toBeDisabled();
      await page.getByRole("button", { name: template === "editorial-calida-v1" ? "Reserva" : "Información", exact: true }).click();
      await page.getByLabel("Fecha", { exact: true }).fill("2027-12-31");
      await page.getByRole("button", { name: "Hero", exact: true }).click();
      await page.getByLabel("Título", { exact: true }).fill(`Bienvenidos a ${title}`);
      await expect(publish).toBeEnabled();
      await page.getByRole("button", { name: "Guardar", exact: true }).click();
      await expect(page.getByTestId("toast-message")).toContainText("Guardado ✓");
      await publish.click();
      await expect(page.getByTestId("toast-message")).toContainText("¡Publicado ✓!");
      await page.goto(`/${config.event.slug}`);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(`Bienvenidos a ${title}`);
    } finally {
      expect((await service.from("events").delete().eq("id", created.data!.id)).error).toBeNull();
    }
  });
}

test("legacy event entry redirects to the current project workspace", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/admin/events");
  await expect(page).toHaveURL(/\/admin\/projects$/);
  await expect(page.getByRole("link", { name: "Crear proyecto" })).toBeVisible();
});
