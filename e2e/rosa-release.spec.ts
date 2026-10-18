import { expect, test } from "@playwright/test";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { loginAsAdmin } from "./helpers/auth";
import { RosaDraftSchema } from "../src/invitations/templates/rosa-ceremonial/v1/schema";
import { fingerprintInvitationConfigDraft } from "../src/invitations/runtime/lifecycle";
import { publishInvitationConfigV1Snapshot } from "../src/invitations/runtime/publishOperation";
import { buildPublishableConfig } from "../tests/helpers/invitation-fixtures";

/** Boundary QA from compiled golden fixtures, NOT #278's operator journey. */
test("Rosa A/B share preview/public renderer, scoped media and canonical URL", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const env = loadTestEnv();
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const records: Array<{ projectId: string; customerId: string; orderId: string; sourcePath: string; publicPaths: string[]; slug: string }> = [];
  const packageResult = await service.from("packages").select("id").eq("slug", "basico").single();
  expect(packageResult.error).toBeNull();
  const evidence = test.info().outputPath("rosa-release-qa");
  mkdirSync(evidence, { recursive: true });
  const measurements: unknown[] = [];
  try {
    await loginAsAdmin(page);
    for (const reduced of [false, true]) {
      const key = reduced ? "b" : "a";
      // These JSON snapshots are generated and regression-checked by compile tests.
      const draft = RosaDraftSchema.parse(JSON.parse(readFileSync(`tests/fixtures/runtime/rosa-${key}.json`, "utf8")));
      const slug = draft.publicFacts.event.slug;
      const projectId = reduced ? "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" : "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
      const customer = await service.from("customers").insert({ name: `Rosa synthetic ${key}`, email: `rosa-${key}@example.test` }).select("id").single();
      expect(customer.error).toBeNull();
      const order = await service.from("orders").insert({ customer_id: customer.data!.id, package_id: packageResult.data!.id, total: 59900, deposit_amount: 0, confirmed_addons: [] }).select("id").single();
      expect(order.error).toBeNull();
      const sourcePath = `${projectId}/assets/${draft.assets[0].assetId}.png`;
      const record = { projectId, customerId: customer.data!.id, orderId: order.data!.id, sourcePath, publicPaths: [] as string[], slug };
      records.push(record);
      expect((await service.from("projects").insert({ id: projectId, slug, customer_id: record.customerId, order_id: record.orderId, package_id: packageResult.data!.id, template_id: null, project_mode: "shared-runtime", status: "approved" })).error).toBeNull();
      const bytes = readFileSync(`public/novi-assets/v1/${reduced ? "watercolor-wash" : "gardenia-corners"}.png`);
      expect((await service.storage.from("project-assets").upload(sourcePath, bytes, { contentType: "image/png" })).error).toBeNull();
      expect((await service.from("project_assets").insert({ id: draft.assets[0].assetId, project_id: projectId, storage_path: sourcePath, filename: `synthetic-${key}.png`, mime_type: "image/png", byte_size: bytes.length, purpose: "invitation", usage_consent_at: draft.provenance.capturedAt, asset_intent: "hero", approved_alt: draft.assets[0].alt })).error).toBeNull();
      const fingerprint = fingerprintInvitationConfigDraft(draft);
      const published = await publishInvitationConfigV1Snapshot({
        draft,
        sources: [{ id: draft.assets[0].assetId, storage_path: sourcePath, mime_type: "image/png" }],
        storage: {
          download: async (bucket, path) => service.storage.from(bucket).download(path),
          upload: async (bucket, path, blob, options) => service.storage.from(bucket).upload(path, blob, options),
          remove: async (bucket, paths) => { const result = await service.storage.from(bucket).remove(paths); if (result.error) throw result.error; },
        },
        persist: async (_approvedDraft, snapshot) => {
          record.publicPaths = snapshot.assets.map((asset) => asset.path);
          const result = await service.from("events").insert({ project_id: projectId, slug: `${slug}-event`, name: draft.publicFacts.event.name, type: "xv", template: "basic-event-v1", status: "published", runtime_draft: draft, runtime_draft_fingerprint: fingerprint, runtime_draft_stale: false, published_runtime: snapshot, runtime_published_fingerprint: fingerprint });
          return { error: result.error ? new Error(result.error.message) : null };
        },
      });
      expect(published.release).toEqual(draft.release);
      expect(JSON.stringify(published)).not.toContain(sourcePath);
      const previewUrl = `/admin/projects/${projectId}/runtime-preview`;
      await page.goto(previewUrl);
      await expect(page.locator('main[data-release="rosa-ceremonial@1"]')).toBeVisible();
      const headings = await page.locator("h1,h2,h3").allTextContents();
      await expect(page.locator('img[alt]')).toHaveAttribute("src", /\/object\/sign\/project-assets\//);
      await page.goto(`/${slug}`);
      await expect(page.locator('main[data-release="rosa-ceremonial@1"]')).toBeVisible();
      expect(await page.locator("h1,h2,h3").allTextContents()).toEqual(headings);
      await expect(page).toHaveTitle(`${draft.content.hero.title} — Novi`);
      await expect(page.locator('img[alt]')).toHaveAttribute("src", /\/object\/public\/runtime-assets\//);
      expect(await page.locator('img[alt]').evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(100);
      await expect(page.getByRole("link", { name: "Confirmar por WhatsApp" })).toHaveCount(reduced ? 0 : 1);
      await expect(page.getByRole("link", { name: "Cómo llegar", exact: false })).toHaveCount(reduced ? 0 : 1);
      if (reduced) await expect(page.locator('[data-beat="welcome"], [data-beat="details"]')).toHaveCount(0);
      await expect(page.locator("[aria-live=polite], [role=timer]")).toHaveCount(0);
      // A different template's ordinary classes and typography must not pick up Rosa CSS.
      expect(await page.evaluate(() => {
        const probe = document.createElement("div");
        probe.innerHTML = '<section class="hero welcome footer"><h1>Outside Rosa</h1><p>Independent content</p></section><section><h1>Outside Rosa</h1><p>Independent content</p></section>';
        document.body.append(probe);
        const [styled, reference] = Array.from(probe.children);
        const properties = ["color", "backgroundColor", "backgroundImage", "padding", "fontFamily", "fontSize"] as const;
        const equivalent = [styled, styled.querySelector("h1")!, styled.querySelector("p")!].every((element, index) => {
          const baseline = [reference, reference.querySelector("h1")!, reference.querySelector("p")!][index];
          return properties.every((property) => getComputedStyle(element)[property] === getComputedStyle(baseline)[property]);
        });
        const tokensStayLocal = getComputedStyle(styled).getPropertyValue("--rosa-paper") === ""
          && getComputedStyle(document.documentElement).getPropertyValue("--rosa-paper") === "";
        probe.remove();
        return equivalent && tokensStayLocal;
      })).toBe(true);
      await page.emulateMedia({ reducedMotion: "reduce" });
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: width === 768 ? 1024 : 900 });
        await page.goto(`/${slug}`);
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        expect(await page.locator("h1").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        expect(await page.locator("h3").evaluateAll((elements) => elements.every((el) => el.scrollWidth <= el.clientWidth))).toBe(true);
        await page.keyboard.press("Tab");
        await expect(page.getByRole("link", { name: "Ver invitación" })).toBeFocused();
        expect(await page.getByRole("link", { name: "Ver invitación" }).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
        if (!reduced) {
          await page.keyboard.press("Tab");
          await expect(page.getByRole("link", { name: "Cómo llegar", exact: false })).toBeFocused();
          await page.keyboard.press("Tab");
          await expect(page.getByRole("link", { name: "Confirmar por WhatsApp" })).toBeFocused();
        }
        if (width === 390) await page.screenshot({ path: `${evidence}/rosa-${key}-focus.png`, fullPage: true });
        await page.evaluate(() => { (document.activeElement as HTMLElement)?.blur(); window.scrollTo(0, 0); });
        await page.screenshot({ path: `${evidence}/rosa-${key}-${width}.png`, fullPage: true });
        const releaseResources = await page.evaluate(() => performance.getEntriesByType("resource")
          .filter((entry) => entry.name.includes("/invitation-releases/"))
          .map((entry) => ({ file: entry.name.split("/").at(-1), bytes: (entry as PerformanceResourceTiming).decodedBodySize })));
        measurements.push({ fixture: key, width, headings, overflow: false, releaseResources });
      }
      // Fonts/media unavailable: confirmed name/date/address remain usable.
      await page.route("**/invitation-releases/**", (route) => route.abort());
      await page.route("**/storage/v1/object/public/**", (route) => route.abort());
      await page.goto(`/${slug}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(draft.content.hero.protagonist);
      await expect(page.getByText(draft.content.moments.at(-1)!.venue.address, { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: `${evidence}/rosa-${key}-fallback.png`, fullPage: true });
      await page.unrouteAll({ behavior: "wait" });
      const noJs = await browser.newContext({ javaScriptEnabled: false });
      const staticPage = await noJs.newPage();
      await staticPage.goto(`/${slug}`);
      await expect(staticPage.getByRole("heading", { level: 1 })).toHaveText(draft.content.hero.protagonist);
      await expect(staticPage.getByText(draft.content.moments.at(-1)!.venue.address, { exact: true })).toBeVisible();
      await noJs.close();
      const unauthenticated = await browser.newContext();
      const anonymous = await unauthenticated.newPage();
      expect((await anonymous.goto(previewUrl))?.status()).toBe(404);
      await unauthenticated.close();
    }
    // Republish/invalid release cannot cross into B or the legacy fallback.
    const [a,b] = records;
    const beforeB = await service.from("events").select("published_runtime").eq("project_id", b.projectId).single();
    expect((await service.from("events").update({ published_runtime: { release: { implementationKey: "rosa-ceremonial", version: 2 } }, published_config: buildPublishableConfig("No usar fallback", { event: { slug: a.slug } }) }).eq("project_id", a.projectId)).error).toBeNull();
    expect((await page.goto(`/${a.slug}`))?.status()).toBe(404);
    await page.goto(`/${b.slug}`);
    await expect(page.locator('main[data-release="rosa-ceremonial@1"]')).toBeVisible();
    expect((await service.from("events").select("published_runtime").eq("project_id", b.projectId).single()).data).toEqual(beforeB.data);
    writeFileSync(`${evidence}/browser-measurements.json`, JSON.stringify(measurements, null, 2) + "\n");
  } finally {
    for (const record of records.reverse()) {
      if (record.publicPaths.length) await service.storage.from("runtime-assets").remove(record.publicPaths);
      await service.storage.from("project-assets").remove([record.sourcePath]);
      await service.from("projects").delete().eq("id", record.projectId);
      await service.from("orders").delete().eq("id", record.orderId);
      await service.from("customers").delete().eq("id", record.customerId);
    }
  }
});
