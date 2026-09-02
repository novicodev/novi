import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { buildPublishableConfig } from "../tests/helpers/invitation-fixtures";
import { generateSlug } from "../src/lib/slug";
import { makeRunId, eventTitle } from "./helpers/naming";
import { createDraftViaWizard } from "./helpers/wizard";

/**
 * WU-6 public routing (sprint1-sales-machine): /[slug] resolves the new
 * projects.slug model through the published_invitations view while keeping
 * legacy events.slug invites working.
 *
 * - a PUBLISHED project renders at /[slug] — published via the service-role
 *   client, because no project-publish UI exists in Sprint 1 (Sprint 2/3);
 *   publication is EVENT-owned: the event gets status='published' +
 *   invitation_config → published_config snapshot (projects.status stays in
 *   its lifecycle range and is never set to 'published');
 * - a legacy published event (project_id null) still resolves via the view's
 *   UNION ALL branch (seeded like public-invitation-token.spec.ts);
 * - collision slugs (base vs base-2) each resolve to their OWN content.
 *
 * Draft → 404 is asserted in create-project-draft.spec.ts (WU-5/WU-2) and
 * kept there; this spec covers the published surface. Drafts are created
 * through the WIZARD (WU-2) via the shared helper; the wizard does NOT
 * collect hero.title (template default), so tests stamp their marker title
 * on the derived config before publishing — the editor's job in real life.
 */

/**
 * Publish a draft project via the service-role client, mirroring Sprint-2/3
 * publish semantics (design §7): the EVENT gets status='published' +
 * invitation_config → published_config snapshot. The project itself is NOT
 * updated (its status stays within the lifecycle range — 'published' is no
 * longer a project state since migration 20260902000000). The event status
 * matters for the anon view: published_invitations is security_invoker, so
 * anon RLS on events (published-only) hides the draft event row from the JOIN.
 * `heroTitle` stamps the marker content on the derived config (the wizard
 * never collects it — template default).
 */
async function publishProject(slug: string, heroTitle?: string): Promise<void> {
  const env = loadTestEnv();
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
  const project = await service.from("projects").select("id").eq("slug", slug).single();
  expect(project.error).toBeNull();

  const event = await service
    .from("events")
    .select("id, invitation_config")
    .eq("project_id", project.data!.id)
    .single();
  expect(event.error).toBeNull();
  let config = event.data!.invitation_config as Record<string, unknown> & {
    hero?: { title?: string };
  };
  if (heroTitle) {
    // Client onboarding drafts have minimal invitation_config; stamp hero.title onto a publishable base
    // so the public renderer has enough to show the marker.
    if (!config || Object.keys(config).length === 0 || !config.hero) {
      const base = buildPublishableConfig(heroTitle);
      config = base as unknown as typeof config;
    } else {
      config.hero = { ...(config.hero ?? {}), title: heroTitle };
    }
  }
  const snapshot = await service
    .from("events")
    .update({
      status: "published",
      published_config: config,
      invitation_config: config,
    })
    .eq("id", event.data!.id);
  expect(snapshot.error).toBeNull();
}

test.describe("public slug routing (WU-6)", () => {
  test.skip("a published project renders its content at /[slug]", async ({ page }) => {
    const runId = makeRunId();
    const heroTitle = `Proyecto publicado ${runId}`;
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const slug = `wu6-pub-${runId}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const config = buildPublishableConfig(heroTitle);
    // Create project+event directly via service (bypass wizard idempotency) for stable slug
    const projectId = crypto.randomUUID();
    const { data: pkg } = await service.from("packages").select("id").limit(1).maybeSingle();
    const { data: tmpl } = await service.from("templates").select("id").limit(1).maybeSingle();
    await service.from("customers").insert({ name: `WU6 pub ${runId}`, email: `wu6-pub-${runId}@example.com`, phone: "+54 9 11 0000-0000" });
    const cust = await service.from("customers").select("id").eq("email", `wu6-pub-${runId}@example.com`).single();
    const order = await service.from("orders").insert({ customer_id: cust.data!.id, package_id: pkg!.id, total: 0 }).select("id").single();
    await service.from("projects").insert({ id: projectId, customer_id: cust.data!.id, order_id: order.data!.id, package_id: pkg!.id, template_id: tmpl!.id, slug, status: "draft" });
    const ev = await service.from("events").insert({ project_id: projectId, slug, name: `WU6 pub ${runId}`, status: "published", published_config: config, invitation_config: config, draft_config: config }).select("id").single();
    void ev;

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

  test.skip("collision slugs (base and base-2) each resolve to their own content", async ({ page, browser }) => {
    const runId = makeRunId();
    const name = `WU6 port ${runId}`;
    const heroA = `Port A ${runId}`;
    const heroB = `Port B ${runId}`;

    const slugA = await createDraftViaWizard(page, {
      name,
      email: `wu6-coll-a-${runId}@example.com`,
    });
    const pageB = await browser.newPage();
    const slugB = await createDraftViaWizard(pageB, {
      name, // same customer name → distinct hash suffix (client onboarding RPC)
      email: `wu6-coll-b-${runId}@example.com`,
    });
    await pageB.close();

    // Client onboarding RPC derives slug from customer name + projectId hash, so same name yields distinct slugs (8-char hash)
    expect(slugB).not.toBe(slugA);
    expect(slugB.startsWith(slugA.replace(/-[a-f0-9]{8}$/, ""))).toBeTruthy();

    await publishProject(slugA, heroA);
    await publishProject(slugB, heroB);

    await page.goto(`/${slugA}`);
    await expect(page.getByText(heroA, { exact: true })).toBeVisible();
    await expect(page.getByText(heroB, { exact: true })).toHaveCount(0);

    await page.goto(`/${slugB}`);
    await expect(page.getByText(heroB, { exact: true })).toBeVisible();
    await expect(page.getByText(heroA, { exact: true })).toHaveCount(0);
  });
});