import { expect, test } from "@playwright/test";
import { makeRunId } from "./helpers/naming";
import { generateSlug } from "../src/lib/slug";

/**
 * WU-2 wizard flow (event-onboarding Slice 2): the PUBLIC wizard at /request
 * (type cards → "Tu evento" → "Información" → "Revisar" → "Crear proyecto")
 * replaces the ProjectForm event fields as the canonical intake. The success
 * view shows the generated slug, and that slug 404s while the project is a
 * draft (private-first). The wizard is the only public intake; the legacy
 * RequestForm remains available in code but is not rendered here. In-slice anchors: type-card-*, conceptual section headings, package/
 * template selects in Revisar, draft-success/draft-slug/draft-link.
 */
test.describe("public wizard draft flow", () => {
  test("wizard creates a draft project; the draft slug 404s", async ({ page }) => {
    const runId = makeRunId();
    const name = `E2E ${runId}`;
    const email = `e2e-${runId}@example.com`;
    const expectedSlug = generateSlug(`${name} boda`);

    await page.goto("/request");

    // The legacy advisory form must not compete with the onboarding wizard.
    await expect(page.getByRole("button", { name: "Enviar solicitud" })).toHaveCount(0);

    // ── Tipo de evento: the five cards; Boda drives the boda definition ──
    await expect(page.getByTestId("type-screen")).toBeVisible();
    await expect(page.getByTestId("wizard-milestones")).toHaveAttribute("aria-label", "Progreso del formulario");
    await expect(page.getByTestId("wizard-milestones").locator('[aria-current="step"]')).toHaveText("Tipo de evento");
    await expect(page.getByTestId("wizard-milestones")).not.toContainText(/Paso\s*\d/);
    await expect(page.getByTestId("type-card-boda")).toBeVisible();
    await expect(page.getByTestId("type-card-cumpleanos")).toBeVisible();
    await expect(page.getByTestId("type-card-xv")).toBeVisible();
    await expect(page.getByTestId("type-card-bautizo")).toBeVisible();
    await expect(page.getByTestId("type-card-otro")).toBeVisible();
    await page.getByTestId("type-card-boda").click();

    // ── Tu evento: contact + boda essentials (coupleNames, celebrant hidden) ──
    await expect(page.getByRole("heading", { name: "Tu evento" })).toBeVisible();
    await page.getByLabel("Tu nombre completo", { exact: true }).fill(name);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Teléfono / WhatsApp", { exact: true }).fill("+54 9 11 5555-0101");

    // WU-3 user decision: boda protagonists (coupleNames) are REQUIRED — the
    // section blocks advancing without them (and date is required too).
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByText("Campo obligatorio", { exact: true }).first()).toBeVisible();
    // We did NOT advance — the "Tu evento" screen is still showing.
    await expect(page.getByRole("heading", { name: "Tu evento" })).toBeVisible();

    // Boda delta field (coupleNames) is the protagonist question…
    await page.getByLabel("Nombres de los novios", { exact: true }).fill("Ana y Luis");
    // …the superseded base `celebrant` field is NOT rendered (review carry).
    await expect(page.getByLabel("Nombre del evento o protagonistas", { exact: true })).toHaveCount(0);
    await page.getByLabel("Fecha", { exact: true }).fill("2030-06-15");
    await page.getByLabel("Lugar", { exact: true }).fill("Salón Central");
    await page.getByLabel("Cantidad de invitados", { exact: true }).fill("120");
    await page.getByRole("button", { name: "Continuar" }).click();

    // The registered boda graph routes large celebrations through its branch
    // node before rejoining at Información.
    await expect(page.getByRole("heading", { name: "Celebración grande" })).toBeVisible();
    await page.getByLabel("Detalles de la celebración grande", { exact: true }).fill("Salón principal");
    await page.getByRole("button", { name: "Continuar" }).click();

    // ── Información: Básico capabilities (rsvp only) — gated fields hidden ──
    await expect(page.getByRole("heading", { name: "Información" })).toBeVisible();
    await expect(page.getByLabel("Anfitriones", { exact: true })).toHaveCount(0);
    await expect(page.getByLabel("Código de vestimenta", { exact: true })).toHaveCount(0);
    await page.getByLabel("Mensaje", { exact: true }).fill("¡Hola familia!");
    await page.getByLabel("Bienvenida", { exact: true }).fill("Gracias por acompañarnos");
    await page.getByRole("button", { name: "Sí", exact: true }).click(); // RSVP enabled
    await page.getByRole("button", { name: "Continuar" }).click();

    // 072 linear-append: Información → Brief de diseño → Assets → Revisar
    await expect(page.getByTestId("brief-screen")).toBeVisible();
    await page.getByLabel("Título", { exact: true }).fill("Boda elegante");
    await page.getByLabel("Resumen", { exact: true }).fill("Resumen para la boda elegante.");
    await page.getByRole("button", { name: "Continuar" }).click();

    await expect(page.getByTestId("assets-screen")).toBeVisible();
    await page.getByRole("button", { name: "Continuar" }).click();

    // ── Revisar: summary + package/template defaults (D3: cheapest + junction) ──
    await expect(page.getByRole("heading", { name: "Revisar" })).toBeVisible();
    await expect(page.getByTestId("review-screen")).toBeVisible();
    // Default package = cheapest (Básico) confirmed in Revisar…
    await expect(page.getByTestId("package-select")).toContainText("Básico");
    // …default template = first of the package_templates junction (Basic Event).
    await expect(page.getByTestId("template-select")).toContainText("Basic Event");
    // Summary reflects the answered fields.
    await expect(page.getByText("Ana y Luis", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Crear proyecto" }).click();

    // ── Success: slug + secure draft link (parity with the old success view) ──
    await expect(page.getByTestId("draft-success")).toBeVisible();
    const slugText = (await page.getByTestId("draft-slug").innerText()).trim();
    expect(slugText).toMatch(/^\/[a-z0-9-]+$/);
    void expectedSlug;

    // Private-first: a draft project is never served publicly → 404.
    const resp = await page.goto(slugText);
    expect(resp?.status()).toBe(404);
    await expect(page.getByText("This page could not be found.")).toBeVisible();
  });

  test("wizard follows the registered boda branch and rejoins at Información", async ({ page }) => {
    const runId = makeRunId();

    await page.goto("/request");
    await page.getByTestId("type-card-boda").click();
    await page.getByLabel("Tu nombre completo", { exact: true }).fill(`Branch ${runId}`);
    await page.getByLabel("Nombres de los novios", { exact: true }).fill("Ana y Luis");
    await page.getByLabel("Fecha", { exact: true }).fill("2030-06-15");
    await page.getByLabel("Cantidad de invitados", { exact: true }).fill("120");
    await page.getByRole("button", { name: "Continuar" }).click();

    await expect(page.getByRole("heading", { name: "Celebración grande" })).toBeVisible();
    await page.getByLabel("Detalles de la celebración grande", { exact: true }).fill("Salón principal");
    await expect(page.getByLabel("Detalles de la celebración íntima", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByRole("heading", { name: "Información" })).toBeVisible();
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByTestId("brief-screen")).toBeVisible();
    await page.getByLabel("Título", { exact: true }).fill("Branch brief");
    await page.getByLabel("Resumen", { exact: true }).fill("Resumen branch para validar linear-append.");
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByTestId("assets-screen")).toBeVisible();
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByRole("heading", { name: "Revisar" })).toBeVisible();
    await expect(page.getByText("Salón principal", { exact: true })).toBeVisible();
  });

  test("changes the decisive answer, clears stale branch data, and reviews the intimate route", async ({ page }) => {
    const runId = makeRunId();

    await page.goto("/request");
    await page.getByTestId("type-card-boda").click();
    await page.getByLabel("Tu nombre completo", { exact: true }).fill(`Route change ${runId}`);
    await page.getByLabel("Nombres de los novios", { exact: true }).fill("Ana y Luis");
    await page.getByLabel("Fecha", { exact: true }).fill("2030-06-15");
    await page.getByLabel("Cantidad de invitados", { exact: true }).fill("120");
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByRole("heading", { name: "Celebración grande" })).toBeVisible();
    await page.getByLabel("Detalles de la celebración grande", { exact: true }).fill("Dato que debe descartarse");
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByRole("heading", { name: "Información" })).toBeVisible();
    await page.getByRole("button", { name: "Volver" }).click();
    await expect(page.getByRole("heading", { name: "Celebración grande" })).toBeVisible();
    await page.getByRole("button", { name: "Volver" }).click();
    await expect(page.getByRole("heading", { name: "Tu evento" })).toBeVisible();
    await page.getByLabel("Cantidad de invitados", { exact: true }).fill("50");
    await page.getByRole("button", { name: "Continuar" }).click();

    await expect(page.getByRole("heading", { name: "Celebración íntima" })).toBeVisible();
    await expect(page.getByTestId("discard-notice")).toContainText("quitamos 1 dato");
    await expect(page.getByLabel("Detalles de la celebración grande", { exact: true })).toHaveCount(0);
    await page.getByLabel("Detalles de la celebración íntima", { exact: true }).fill("Reunión familiar");
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByTestId("brief-screen")).toBeVisible();
    await page.getByLabel("Título", { exact: true }).fill("Reunión brief");
    await page.getByLabel("Resumen", { exact: true }).fill("Resumen reunión para el intimate route.");
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByTestId("assets-screen")).toBeVisible();
    await page.getByRole("button", { name: "Continuar" }).click();

    await expect(page.getByRole("heading", { name: "Revisar" })).toBeVisible();
    await expect(page.getByText("Reunión familiar", { exact: true })).toBeVisible();
    await expect(page.getByText("Dato que debe descartarse", { exact: true })).toHaveCount(0);
  });
});
