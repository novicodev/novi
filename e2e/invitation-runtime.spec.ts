import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { buildPublishableConfig } from "../tests/helpers/invitation-fixtures";
import { buildCatalinaRuntimeData } from "../tests/helpers/runtime-fixtures";
import { generateToken } from "../src/lib/guest-rsvp/token";
import { makeRunId } from "./helpers/naming";

test.describe("Invitation Runtime Catalina v1", () => {
  const env = loadTestEnv();
  const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
  const runId = makeRunId();
  const slug = `catalina-runtime-${runId}`;
  const otherSlug = `catalina-other-${runId}`;
  const guestToken = generateToken();
  const otherGuestToken = generateToken();

  test.beforeAll(async () => {
    const config = buildPublishableConfig(`Catalina runtime ${runId}`, {
      event: { slug },
      hero: { title: "Legacy Catalina" },
    });
    const runtime = buildCatalinaRuntimeData(slug);
    const insert = await service.from("events").insert({
      slug,
      name: config.event.name,
      type: "xv",
      template: "basic-event-v1",
      status: "published",
      draft_config: config,
      published_config: config,
      runtime_draft: {
        ...runtime,
        content: {
          ...runtime.content,
          hero: { ...runtime.content.hero, protagonist: "BORRADOR NO PUBLICADO" },
        },
      },
      published_runtime: runtime,
    });
    if (insert.error) throw new Error(insert.error.message);

    const guests = await service.from("guests").insert([
      { slug, token: guestToken, name: "Ana María", treatment: "a" },
      { slug: otherSlug, token: otherGuestToken, name: "Invitado de otro evento", treatment: "d" },
    ]);
    if (guests.error) throw new Error(guests.error.message);
  });

  test.afterAll(async () => {
    await service.from("guests").delete().in("token", [guestToken, otherGuestToken]);
    await service.from("events").delete().eq("slug", slug);
  });

  test("renders only the published runtime snapshot and keeps the legacy route", async ({ page }) => {
    const runtimeResponse = await page.goto(`/i/${slug}`);
    expect(runtimeResponse?.status()).toBe(200);
    await expect(page.locator('[data-runtime-release="catalina-xv@1"]')).toBeVisible();
    await expect(page.getByText("Catalina Valencia Gutierrez", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("BORRADOR NO PUBLICADO", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Reproducir música" }).first()).toBeVisible();

    const legacyResponse = await page.goto(`/${slug}`);
    expect(legacyResponse?.status()).toBe(200);
    await expect(page.getByText("Legacy Catalina", { exact: true })).toBeVisible();
  });

  test("personalizes only with a token bound to the same slug", async ({ page }) => {
    await page.goto(`/i/${slug}?invitacion=${guestToken}`);
    await expect(page.getByText(/Hola, Ana María/)).toBeVisible();
    const rsvp = page.getByRole("link", { name: /Confirmar por WhatsApp/ });
    await expect(rsvp).toHaveAttribute("href", /Ana%20Mar%C3%ADa/);

    await page.goto(`/i/${slug}?invitacion=${otherGuestToken}`);
    await expect(page.getByText("Invitado de otro evento", { exact: false })).toHaveCount(0);
    await expect(page.getByText("Será un honor contar contigo.", { exact: true })).toBeVisible();
  });

  test("keeps Catalina usable without horizontal overflow on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/i/${slug}`);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    const rsvpLink = page.getByRole("link", { name: /Confirmar por WhatsApp/ });
    await rsvpLink.scrollIntoViewIfNeeded();
    await expect(rsvpLink).toBeVisible();
  });

  test("404s for an unknown slug or an unavailable release", async ({ page }) => {
    expect((await page.goto(`/i/runtime-missing-${runId}`))?.status()).toBe(404);

    const unavailableSlug = `runtime-release-missing-${runId}`;
    const config = buildPublishableConfig(unavailableSlug, { event: { slug: unavailableSlug } });
    const unavailable = buildCatalinaRuntimeData(unavailableSlug);
    unavailable.release.version = 99;
    const inserted = await service.from("events").insert({
      slug: unavailableSlug,
      name: unavailableSlug,
      type: "xv",
      template: "basic-event-v1",
      status: "published",
      draft_config: config,
      published_config: config,
      published_runtime: unavailable,
    });
    if (inserted.error) throw new Error(inserted.error.message);
    try {
      expect((await page.goto(`/i/${unavailableSlug}`))?.status()).toBe(404);
    } finally {
      await service.from("events").delete().eq("slug", unavailableSlug);
    }
  });
});
