import { expect, type Page } from "@playwright/test";

/**
 * Shared wizard consumer (WU-2): complete the PUBLIC wizard end-to-end
 * (Boda card → "Tu evento" → "Información" → "Revisar" → "Crear proyecto")
 * and return the generated draft slug. Used by specs that need a real draft
 * (e.g. slug-routing) without re-pinning every anchor — the canonical anchor
 * assertions live in create-project-draft.spec.ts.
 *
 * WU-3: optional `fields` fills extra "Tu evento" questions (location /
 * guestCount) when a spec needs a project event with those answers persisted
 * (e.g. the admin correction flow). Backward compatible — omitted keys are
 * skipped.
 */
export async function createDraftViaWizard(
  page: Page,
  opts: {
    name: string;
    email: string;
    fields?: { location?: string; guestCount?: string };
  },
): Promise<string> {
  await page.goto("/request");
  await page.getByTestId("type-card-boda").click();
  await page.getByLabel("Tu nombre completo", { exact: true }).fill(opts.name);
  await page.getByLabel("Email", { exact: true }).fill(opts.email);
  await page.getByLabel("Nombres de los novios", { exact: true }).fill("Ana y Luis");
  await page.getByLabel("Fecha", { exact: true }).fill("2030-06-15");
  if (opts.fields?.location) {
    await page.getByLabel("Lugar", { exact: true }).fill(opts.fields.location);
  }
  if (opts.fields?.guestCount) {
    await page.getByLabel("Cantidad de invitados", { exact: true }).fill(opts.fields.guestCount);
  }
  await page.getByRole("button", { name: "Continuar" }).click();
  const isLargeParty = ["100", "120", "150", "200"].includes(opts.fields?.guestCount ?? "");
  await expect(
    page.getByRole("heading", { name: isLargeParty ? "Celebración grande" : "Celebración íntima" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Crear proyecto" }).click();
  await expect(page.getByTestId("draft-success")).toBeVisible();
  const slugText = await page.getByTestId("draft-slug").textContent();
  expect(slugText).not.toBeNull();
  return slugText!.replace(/^\//, "");
}
