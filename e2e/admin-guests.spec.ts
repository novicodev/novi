import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { buildPublishableConfig } from "../tests/helpers/invitation-fixtures";
import { generateSlug } from "../src/lib/slug";
import { generateToken } from "../src/lib/guest-rsvp/token";
import { makeRunId, eventTitle } from "./helpers/naming";
import { loginAsAdmin } from "./helpers/auth";

/**
 * Slice D — admin guest management (spec guest-rsvp "Admin Guest Management
 * Surface"):
 *  - bulk mint from the textarea (`nombre | tel/email` per line) with per-line
 *    errors, list + per-status counts;
 *  - copy personalized link `<site>/<slug>?invitacion=<token>`;
 *  - manual status toggle pending|confirmed|declined persists + refreshes
 *    counts.
 * The admin user comes from `pnpm seed:admin` (helpers/auth.ts login). Events
 * and guests are seeded via the service-role client in beforeEach: retry
 * semantics are NOT guaranteed to re-run beforeAll-seeded state — Playwright
 * may retry in a fresh worker or reuse the same one depending on version and
 * config, so beforeAll-seeded rows could be polluted on retry. beforeEach
 * re-seeds with a fresh runId for every attempt, keeping retries deterministic
 * regardless of worker reuse.
 */
const WHATSAPP_NUMBER = "521234567890";

// Mirrors the app's fallback (src/lib/validation/guests.ts resolveSiteUrl):
// NEXT_PUBLIC_SITE_URL is not set in the test env, so the prod build inlines
// the localhost fallback — the expected link is fully deterministic.
function expectedSiteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";
}

test.describe("admin guest management", () => {
  let mintEventId: string;
  let manageEventId: string;
  let manageSlug: string;
  let pendingToken: string;
  let confirmedToken: string;

  // Fresh fixtures per test AND per retry attempt (see file header): Playwright
  // retries re-run the failed test in the same worker, so this must re-seed.
  test.beforeEach(async () => {
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    const runId = makeRunId();
    const seedEvent = async (caso: string) => {
      const title = eventTitle(runId, caso);
      const config = buildPublishableConfig(title);
      config.rsvp = { enabled: true, whatsappNumber: WHATSAPP_NUMBER, text: null };
      const slug = generateSlug(title);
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
      return { id: event.data.id as string, slug };
    };

    // Mint test needs an event with NO guests.
    const mint = await seedEvent("admin-mint");
    mintEventId = mint.id;

    // Copy/toggle tests need an event with known guests.
    const manage = await seedEvent("admin-manage");
    manageEventId = manage.id;
    manageSlug = manage.slug;

    pendingToken = generateToken();
    confirmedToken = generateToken();
    const guests = await service.from("guests").insert([
      { event_id: manageEventId, token: pendingToken, name: "Pendiente A", status: "pending" },
      { event_id: manageEventId, token: confirmedToken, name: "Confirmada B", status: "confirmed" },
    ]);
    if (guests.error) throw new Error(`guest seed failed: ${guests.error.message}`);
  });

  test("admin mints guests from the textarea with a per-line error and sees counts", async ({
    page,
  }) => {
    await loginAsAdmin(page);
    await page.goto(`/admin/events/${mintEventId}/guests`);

    // Fresh event → zeroed counts
    await expect(page.getByText("Pendientes: 0", { exact: true })).toBeVisible();
    await expect(page.getByText("Confirmados: 0", { exact: true })).toBeVisible();

    await page.getByLabel("Invitados (uno por línea)").fill("Ana María | +54 11 5555\nJuan\nMal | zz");
    await page.getByRole("button", { name: "Crear invitados" }).click();

    // Valid rows render
    await expect(page.getByText("Ana María", { exact: true })).toBeVisible();
    await expect(page.getByText("Juan", { exact: true })).toBeVisible();

    // Per-line error reported for the invalid contact
    await expect(page.getByText(/Línea 3:/)).toBeVisible();

    // Counts refresh: 2 pending, 0 confirmed, 0 declined
    await expect(page.getByText("Pendientes: 2", { exact: true })).toBeVisible();
    await expect(page.getByText("Confirmados: 0", { exact: true })).toBeVisible();
    await expect(page.getByText("Declinados: 0", { exact: true })).toBeVisible();
  });

  test("copy link produces <site>/<slug>?invitacion=<token>", async ({ page }) => {
    // Stub the clipboard (headless Chromium has no real one): capture the
    // written text instead of granting permissions.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: (text: string) => {
            (window as unknown as { __copiedText?: string }).__copiedText = text;
          },
        },
        configurable: true,
      });
    });

    await loginAsAdmin(page);
    await page.goto(`/admin/events/${manageEventId}/guests`);

    const row = page.getByRole("row", { name: /Pendiente A/ });
    await row.getByRole("button", { name: "Copiar link" }).click();

    const copied = await page.evaluate(
      () => (window as unknown as { __copiedText?: string }).__copiedText
    );
    expect(copied).toBe(`${expectedSiteUrl()}/${manageSlug}?invitacion=${pendingToken}`);
  });

  test("status toggle persists and updates the counts", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(`/admin/events/${manageEventId}/guests`);

    // Initial state: 1 pending (Pendiente A) + 1 confirmed (Confirmada B)
    await expect(page.getByText("Pendientes: 1", { exact: true })).toBeVisible();
    await expect(page.getByText("Confirmados: 1", { exact: true })).toBeVisible();

    const row = page.getByRole("row", { name: /Pendiente A/ });
    await row.getByRole("combobox").selectOption("confirmed");

    // Counts refresh after the toggle
    await expect(page.getByText("Pendientes: 0", { exact: true })).toBeVisible();
    await expect(page.getByText("Confirmados: 2", { exact: true })).toBeVisible();

    // The row now shows the confirmed state
    await expect(row.getByRole("combobox")).toHaveValue("confirmed");

    // Persisted in the DB (admin writes go through the RLS admin policy)
    const env = loadTestEnv();
    const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });
    const { data, error } = await service
      .from("guests")
      .select("status")
      .eq("event_id", manageEventId)
      .eq("name", "Pendiente A")
      .maybeSingle();
    expect(error).toBeNull();
    expect(data?.status).toBe("confirmed");
  });
});