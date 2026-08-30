import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { makeRunId } from "./helpers/naming";
import { loginAsAdmin } from "./helpers/auth";
import { createDraftViaWizard } from "./helpers/wizard";

/**
 * WU-3 admin correction flow (Slice 3 — invitation-editor R1.1, design D8):
 *
 * A PROJECT event (created by the public wizard) opens the correction surface
 * at /admin/events/:id/edit (the page branches on project_id): the read-only
 * `form_answers` view shows the canonical tree, the admin edits the INPUT
 * (guestCount 120→250, location), saves via "Guardar corrección", and the
 * system re-derives the OUTPUT — `invitation_config` is verified against the
 * database as the transform's deterministic result (never hand-edited; a
 * unidirectional sync form_answers → transform → invitation_config).
 */
test.describe("admin correction of project events (WU-3)", () => {
  test("corrects answers; the derived config updates deterministically", async ({ page }) => {
    const runId = makeRunId();
    const slug = await createDraftViaWizard(page, {
      name: `E2E Admin ${runId}`,
      email: `e2e-admin-${runId}@example.com`,
      fields: { guestCount: "120", location: "Salón Central" },
    });

    // Locate the project event via the service-role client (ground truth).
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });
    const project = await service.from("projects").select("id").eq("slug", slug).single();
    expect(project.error).toBeNull();
    const event = await service
      .from("events")
      .select("id, form_answers, invitation_config")
      .eq("project_id", project.data!.id)
      .single();
    expect(event.error).toBeNull();
    const eventId = event.data!.id;
    // The wizard persisted the client's answers (canonical blob).
    expect((event.data!.form_answers as Record<string, unknown>).guestCount).toBe("120");
    expect((event.data!.form_answers as Record<string, unknown>).location).toBe("Salón Central");

    await loginAsAdmin(page);

    // Project events open the correction surface (editor branch on project_id).
    await page.goto(`/admin/events/${eventId}/edit`);
    await expect(page.getByTestId("correction-panel")).toBeVisible();
    // Read-only canonical answers view.
    await expect(page.getByTestId("correction-answers")).toContainText("guestCount");
    await expect(page.getByTestId("correction-answers")).toContainText("120");
    // Read-only derived config shows the transform output at read time.
    await expect(page.getByTestId("correction-derived-config")).toContainText("Salón Central");

    // Correct the INPUT: guestCount 120→250 + location.
    await page.getByLabel("Cantidad de invitados", { exact: true }).fill("250");
    await page.getByLabel("Lugar", { exact: true }).fill("Jardín Principal");
    await page.getByTestId("correction-save").click();
    await expect(page.getByTestId("correction-message")).toContainText("Corrección guardada");

    // The panel re-derives its read-only display from the action result.
    await expect(page.getByTestId("correction-derived-config")).toContainText("Jardín Principal");

    // Ground truth: form_answers updated AND invitation_config re-derived
    // (deterministic transform output — never a manual double-write).
    const after = await service
      .from("events")
      .select("form_answers, invitation_config, location, celebrant")
      .eq("id", eventId)
      .single();
    expect(after.error).toBeNull();
    const answers = after.data!.form_answers as Record<string, unknown>;
    expect(answers.guestCount).toBe("250");
    expect(answers.location).toBe("Jardín Principal");
    // Structured A column updated atomically with the answers.
    expect(after.data!.location).toBe("Jardín Principal");
    // Derived C projection re-derived by the transform (boda: protagonists
    // come from coupleNames; the celebrant column stays null — D5).
    const config = after.data!.invitation_config as { event: { location?: string; protagonists?: string } };
    expect(config.event.location).toBe("Jardín Principal");
    expect(config.event.protagonists).toBe("Ana y Luis");
    expect(after.data!.celebrant).toBeNull();
  });
});