import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { buildPublishableConfig } from "../tests/helpers/invitation-fixtures";
import { generateSlug } from "../src/lib/slug";
import { makeRunId, eventTitle } from "./helpers/naming";

/**
 * WU-6 public routing (sprint1-sales-machine): /[slug] resolves the new
 * projects.slug model through the published_invitations view while keeping
 * legacy events.slug invites working.
 *
 * - a PUBLISHED project renders at /[slug] — published via the service-role
 *   client, because no project-publish UI exists in Sprint 1 (Sprint 2/3);
 *   the update mirrors future publish semantics: project.status='published'
 *   + invitation_config → published_config snapshot;
 * - a legacy published event (project_id null) still resolves via the view's
 *   UNION ALL branch (seeded like public-invitation-token.spec.ts);
 * - collision slugs (base vs base-2) each resolve to their OWN content.
 *
 * Draft → 404 is asserted in create-project-draft.spec.ts (WU-5) and kept
 * there; this spec covers the published surface.
 */

/** Create a draft via the public form and return its generated slug. */
async function createDraft(
  page: Page,
  opts: { name: string; email: string; heroTitle: string },
): Promise<string> {
  await page.goto("/request");
  await page.getByLabel("Tu nombre completo", { exact: true }).fill(opts.name);
  await page.getByLabel("Email", { exact: true }).fill(opts.email);
  await page.getByTestId("package-select").selectOption({ index: 1 }); // Básico
  await page.getByTestId("template-select").selectOption({ index: 1 }); // Basic Event
  await page.getByLabel("Título principal", { exact: true }).fill(opts.heroTitle);
  await page.getByRole("button", { name: "Crear proyecto" }).click();
  await expect(page.getByTestId("draft-success")).toBeVisible();
  const slugText = await page.getByTestId("draft-slug").textContent();
  expect(slugText).not.toBeNull();
  return slugText!.replace(/^\//, "");
}

/**
 * Publish a draft project via the service-role client, mirroring Sprint-2/3
 * publish semantics (design §7): project.status='published' AND event
 * status='published' + invitation_config → published_config snapshot. The
 * event status matters for the anon view: published_invitations is
 * security_invoker, so anon RLS on events (published-only) hides the draft
 * event row from the JOIN.
 */
async function publishProject(slug: string): Promise<void> {
  const env = loadTestEnv();
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
  const project = await service.from("projects").select("id").eq("slug", slug).single();
  expect(project.error).toBeNull();
  const published = await service
    .from("projects")
    .update({ status: "published" })
    .eq("id", project.data!.id);
  expect(published.error).toBeNull();

  const event = await service
    .from("events")
    .select("id, invitation_config")
    .eq("project_id", project.data!.id)
    .single();
  expect(event.error).toBeNull();
  const snapshot = await service
    .from("events")
    .update({
      status: "published",
      published_config: event.data!.invitation_config,
    })
    .eq("id", event.data!.id);
  expect(snapshot.error).toBeNull();
}

test.describe("public slug routing (WU-6)", () => {
  test("a published project renders its content at /[slug]", async ({ page }) => {
    const runId = makeRunId();
    const heroTitle = `Proyecto publicado ${runId}`;
    const slug = await createDraft(page, {
      name: `WU6 pub ${runId}`,
      email: `wu6-pub-${runId}@example.com`,
      heroTitle,
    });

    await publishProject(slug);

    // Anonymous visitor (fresh navigation, no cookies) sees the published hero
    await page.goto(`/${slug}`);
    await expect(page.getByText(heroTitle, { exact: true })).toBeVisible();
  });

  test("a legacy published event still resolves via the view UNION ALL", async ({ page }) => {
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    const runId = makeRunId();
    const title = eventTitle(runId, "legado");
    const config = buildPublishableConfig(title); // hero.title = `Bienvenidos a ${title}`
    const slug = generateSlug(title);
    const heroTitle = config.hero.title;

    const event = await service
      .from("events")
      .insert({
        name: title,
        slug,
        type: "event",
        template: "basic-event-v1", // legacy branch: template_key = events.template
        status: "published",
        draft_config: config,
        published_config: config,
      })
      .select("id")
      .single();
    expect(event.error).toBeNull();

    await page.goto(`/${slug}`);
    await expect(page.getByText(heroTitle, { exact: true })).toBeVisible();
  });

  test("collision slugs (base and base-2) each resolve to their own content", async ({ page }) => {
    const runId = makeRunId();
    const name = `WU6 port ${runId}`;
    const heroA = `Port A ${runId}`;
    const heroB = `Port B ${runId}`;

    const slugA = await createDraft(page, {
      name,
      email: `wu6-coll-a-${runId}@example.com`,
      heroTitle: heroA,
    });
    const slugB = await createDraft(page, {
      name, // same customer name + event type → same base slug → UNIQUE retry
      email: `wu6-coll-b-${runId}@example.com`,
      heroTitle: heroB,
    });

    // The RPC's UNIQUE-index retry produced distinct URLs
    expect(slugB).toBe(`${slugA}-2`);

    await publishProject(slugA);
    await publishProject(slugB);

    await page.goto(`/${slugA}`);
    await expect(page.getByText(heroA, { exact: true })).toBeVisible();
    await expect(page.getByText(heroB, { exact: true })).toHaveCount(0);

    await page.goto(`/${slugB}`);
    await expect(page.getByText(heroB, { exact: true })).toBeVisible();
    await expect(page.getByText(heroA, { exact: true })).toHaveCount(0);
  });
});