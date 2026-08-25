import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { buildPublishableConfig } from "../tests/helpers/invitation-fixtures";
import { generateSlug } from "../src/lib/slug";
import { generateToken } from "../src/lib/guest-rsvp/token";
import { makeRunId, eventTitle } from "./helpers/naming";

/**
 * Slice C — public invitation token (`?invitacion=`) carve-out (spec
 * public-invitation delta):
 *  - valid token of a PUBLISHED event personalizes the greeting + WhatsApp
 *    prefill server-side (identity wins over `?guest=`);
 *  - invalid/absent token renders IDENTICALLY to today (generic, no error,
 *    no partial identity, never 404);
 *  - `?guest=` remains a fully functional reactive source.
 * Guests are seeded via the service-role client in test setup (admin mint UI
 * is Slice D); the local-stack guard runs in e2e/global-setup.ts.
 */
const WHATSAPP_NUMBER = "521234567890";
const GUEST_NAME = "Ana María";

test.describe("public invitation token personalization", () => {
  let slug: string;
  let validToken: string;
  let invalidToken: string;

  test.beforeAll(async () => {
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    const runId = makeRunId();
    const title = eventTitle(runId, "token");
    const config = buildPublishableConfig(title);
    // buildPublishableConfig only merges event/hero overrides — set rsvp explicitly
    config.rsvp = { enabled: true, whatsappNumber: WHATSAPP_NUMBER, text: null };
    slug = generateSlug(title);
    validToken = generateToken();
    invalidToken = generateToken();

    const event = await service
      .from("events")
      .insert({
        name: title,
        slug,
        type: "event",
        template: "editorial-calida-v1",
        status: "published",
        draft_config: config,
        published_config: config,
      })
      .select("id, slug")
      .single();
    if (event.error) throw new Error(`event seed failed: ${event.error.message}`);

    const guest = await service.from("guests").insert({
      event_id: event.data.id,
      token: validToken,
      name: GUEST_NAME,
    });
    if (guest.error) throw new Error(`guest seed failed: ${guest.error.message}`);
  });

  test("valid token injects the resolved identity into greeting and WhatsApp prefill", async ({
    page,
  }) => {
    const resp = await page.goto(`/${slug}?invitacion=${validToken}`);
    expect(resp?.status()).toBe(200);

    // Greeting shows the server-resolved name
    await expect(page.getByText(GUEST_NAME, { exact: true })).toBeVisible();

    // WhatsApp prefill includes the name (encoded)
    const waLink = page.getByRole("link", { name: "Confirmar por WhatsApp" });
    await expect(waLink).toHaveAttribute("data-whatsapp-number", WHATSAPP_NUMBER);
    await expect(waLink).toHaveAttribute("href", new RegExp(encodeURIComponent(GUEST_NAME)));
  });

  test("server identity wins over a conflicting ?guest= value", async ({ page }) => {
    const resp = await page.goto(`/${slug}?invitacion=${validToken}&guest=Guest%20Query`);
    expect(resp?.status()).toBe(200);

    await expect(page.getByText(GUEST_NAME, { exact: true })).toBeVisible();
    await expect(page.getByText("Guest Query", { exact: true })).toHaveCount(0);
  });

  test("invalid token renders identically to no token (no error, no partial identity)", async ({
    page,
  }) => {
    const invalidResp = await page.goto(`/${slug}?invitacion=${invalidToken}`);
    expect(invalidResp?.status()).toBe(200);

    // No greeting is rendered (identity unresolved) and the name never leaks
    await expect(page.getByText(GUEST_NAME, { exact: true })).toHaveCount(0);
    await expect(page.locator('p[aria-live="polite"]')).toHaveCount(0);

    // Generic surface still renders (hero + RSVP section), never a 404 —
    // the SAME marker set the absent-token test asserts below.
    await expect(page.getByRole("heading", { name: "Confirma tu asistencia" })).toBeVisible();
    await expect(page.getByText("This page could not be found.")).toHaveCount(0);
  });

  test("absent token leaves the page unchanged (today's behavior)", async ({ page }) => {
    const resp = await page.goto(`/${slug}`);
    expect(resp?.status()).toBe(200);

    await expect(page.getByText(GUEST_NAME, { exact: true })).toHaveCount(0);
    await expect(page.locator('p[aria-live="polite"]')).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Confirma tu asistencia" })).toBeVisible();
  });

  test("?guest= remains a working reactive source", async ({ page }) => {
    const resp = await page.goto(`/${slug}?guest=Ana%20Query`);
    expect(resp?.status()).toBe(200);

    await expect(page.getByText("Ana Query", { exact: true })).toBeVisible();
    const waLink = page.getByRole("link", { name: "Confirmar por WhatsApp" });
    await expect(waLink).toHaveAttribute("href", new RegExp(encodeURIComponent("Ana Query")));
  });
});