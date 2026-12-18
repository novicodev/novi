import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { loginAsAdmin } from "./helpers/auth";
import { makeRunId } from "./helpers/naming";
import { loadTestEnv } from "../tests/helpers/test-env";
import { hashOnboardingToken } from "../src/lib/onboarding/access";
import { buildPublishableConfig } from "../tests/helpers/invitation-fixtures";

test.describe("InvitationConfigV1 publication", () => {
  for (const direction of [
    { world: "jardin_encantado", layout: "garden-editorial", palette: "sage-rose" },
    { world: "noche_de_gala", layout: "portrait-ceremony", palette: "midnight-lilac" },
  ] as const) {
    test(`generates, previews, approves, and publishes the exact configuration: ${direction.world}`, async ({ page }) => {
      const env = loadTestEnv();
      const service = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false },
      });
      const runId = makeRunId().toLowerCase();
      const projectId = crypto.randomUUID();
      const slug = `shared-runtime-${runId}`;
      const sourcePath = `${projectId}/assets/${crypto.randomUUID()}.png`;
      let customerId: string | null = null;
      let orderId: string | null = null;
      let requestId: string | null = null;
      let runtimePaths: string[] = [];

      const packageResult = await service.from("packages").select("id").eq("slug", "basico").single();
      expect(packageResult.error).toBeNull();

      try {
        const customer = await service
          .from("customers")
          .insert({ name: `Shared Runtime ${runId}`, email: `${slug}@example.com` })
          .select("id")
          .single();
        expect(customer.error).toBeNull();
        customerId = customer.data!.id;

        const order = await service
          .from("orders")
          .insert({ customer_id: customerId, package_id: packageResult.data!.id, total: 100000, deposit_amount: 40000, confirmed_addons: [] })
          .select("id")
          .single();
        expect(order.error).toBeNull();
        orderId = order.data!.id;

        expect((await service.from("projects").insert({
          id: projectId,
          customer_id: customerId,
          order_id: orderId,
          package_id: packageResult.data!.id,
          template_id: null,
          project_mode: "shared-runtime",
          slug,
          status: "approved",
        })).error).toBeNull();

        const request = await service.from("service_requests").insert({
          project_id: projectId,
          public_ref: `sol-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
          idempotency_hash: hashOnboardingToken(crypto.randomUUID()),
          contact_name: `Shared Runtime ${runId}`,
          contact_channel: "email",
          contact_value: `${slug}@example.com`,
          event_type: "xv",
          consent_at: new Date().toISOString(),
          source: "e2e",
          status: "converted",
        }).select("id").single();
        expect(request.error).toBeNull();
        requestId = request.data!.id;

        // Production generation requires confirmed commercial scope and payment.
        expect((await service.from("project_payments").insert({
          project_id: projectId,
          amount: 40000,
          payment_type: "deposit",
          method: "other",
          status: "confirmed",
          paid_at: new Date().toISOString(),
          source: "gateway",
          provider: "local-fixture",
          external_id: runId,
        })).error).toBeNull();

        const ready = await service.rpc("onboarding_commercial_ready", { p_project_id: projectId });
        expect(ready.error).toBeNull();
        expect(ready.data).toBe(true);

        expect((await service.from("events").insert({
          project_id: projectId,
          slug: `${slug}-event`,
          name: "XV de Ana",
          type: "xv",
          // `events.template` remains a legacy NOT NULL column. Project mode,
          // not this compatibility value, owns the Shared Runtime pipeline.
          template: "basic-event-v1",
          status: "draft",
          form_answers: {
            type: "xv",
            xvDisplayName: "Ana",
            xvDate: "2027-10-03",
            hasReligiousCeremony: "no",
            receptionVenue: "La Mansión",
            receptionAddress: "Santa Elena",
            receptionTime: "19:00",
            receptionMapsUrl: "https://maps.google.com/?q=La+Mansion",
            xvRsvpPhone: "+57 300 123 4567",
            xvRsvpDeadline: "2027-09-20",
            xvTextMode: "novi_proposes",
          },
        })).error).toBeNull();

        expect((await service.from("project_briefs").insert({
          project_id: projectId,
          definition_id: "brief-v3",
          definition_version: 3,
          revision: 1,
          title: "XV de Ana",
          summary: "Una noche especial",
          content: { world: direction.world, sensations: ["intima", "delicada"] },
        })).error).toBeNull();

        const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
        expect((await service.storage.from("project-assets").upload(sourcePath, png, { contentType: "image/png" })).error).toBeNull();
        expect((await service.from("project_assets").insert({
          project_id: projectId,
          storage_path: sourcePath,
          filename: "ana.png",
          mime_type: "image/png",
          byte_size: png.byteLength,
          purpose: "invitation",
          usage_consent_at: new Date().toISOString(),
          asset_intent: "hero",
          approved_alt: "Retrato de Ana",
        })).error).toBeNull();

        await loginAsAdmin(page);
        await page.goto(`/admin/projects/${projectId}?tab=diseno`);
        await page.getByRole("button", { name: "Generar configuración" }).click();
        await expect(page.getByText("Configuración generada. Revísala antes de aprobar.", { exact: true })).toBeVisible();
        await expect(page.getByText("Generada", { exact: true })).toBeVisible();

        const previewHref = await page.getByRole("link", { name: "Previsualizar configuración" }).getAttribute("href");
        const preview = await page.context().newPage();
        await preview.goto(previewHref!);
        await expect(preview.getByText("Ana", { exact: true }).first()).toBeVisible();
        await expect(preview.locator(".shared-runtime__invitation")).toHaveCount(0);
        await expect(preview.locator("main.shared-runtime")).toHaveAttribute("data-runtime-layout", direction.layout);
        const previewFrames = await preview.locator("[data-beat]").evaluateAll((frames) => frames.map((frame) => ({
          beat: frame.getAttribute("data-beat"),
          surface: frame.getAttribute("data-surface-role"),
          headings: Array.from(frame.querySelectorAll("h1, h2, h3"), (heading) => heading.textContent),
        })));
        expect(previewFrames.map((frame) => frame.beat)).toEqual(["hero", "moments", "venue", "response"]);
        await preview.close();

        await page.getByRole("button", { name: "Aprobar esta configuración" }).click();
        await expect(page.getByText("Configuración aprobada. Ya puede publicarse.", { exact: true })).toBeVisible();
        await expect(page.getByText("Aprobada", { exact: true })).toBeVisible();

        await page.getByRole("button", { name: "Publicar configuración aprobada" }).click();
        await expect(page.getByText("La configuración aprobada quedó publicada.", { exact: true })).toBeVisible();
        await expect(page.getByRole("link", { name: `Abrir /${slug}` })).toBeVisible();

        const event = await service
          .from("events")
          .select("status, runtime_draft, published_runtime, runtime_draft_fingerprint, runtime_approved_fingerprint, runtime_published_fingerprint, runtime_approval_policy")
          .eq("project_id", projectId)
          .single();
        expect(event.error).toBeNull();
        expect(event.data?.status).toBe("published");
        expect(event.data?.runtime_draft.content.narrative).toEqual({});
        expect(event.data?.published_runtime.content.narrative).toEqual({});
        expect(event.data?.published_runtime.content).not.toHaveProperty("invitation");
        expect(event.data?.published_runtime.design).toMatchObject({
          composition: { layoutKey: direction.layout },
          theme: { colorPalette: direction.palette },
        });
        expect(event.data?.runtime_draft).toMatchObject({
          provenance: { sources: { facts: {}, brief: { revision: 1 }, entitlements: {}, assets: { count: 1 } } },
          assets: [{ assetId: expect.any(String) }],
        });
        expect(event.data?.published_runtime).toMatchObject({
          provenance: { sources: { facts: {}, brief: { revision: 1 }, entitlements: {}, assets: { count: 1 } } },
          assets: [{ path: expect.stringMatching(/^runtime\//) }],
          capabilities: {
            countdown: { payload: { target: "event-start" }, fallback: "omit" },
            whatsappRsvp: {
              payload: {
                phone: "573001234567",
                message: "Quiero confirmar mi asistencia a XV de Ana.",
                deadline: "2027-09-20",
              },
              fallback: "omit",
            },
          },
        });
        expect(event.data?.runtime_draft_fingerprint).toMatch(/^[a-f0-9]{64}$/);
        expect(event.data?.runtime_approved_fingerprint).toBe(event.data?.runtime_draft_fingerprint);
        expect(event.data?.runtime_published_fingerprint).toBe(event.data?.runtime_draft_fingerprint);
        expect(event.data?.runtime_approval_policy).toBe("manual");
        expect(JSON.stringify(event.data?.published_runtime)).not.toContain(sourcePath);
        runtimePaths = ((event.data?.published_runtime as { assets?: Array<{ path: string }> })?.assets ?? [])
          .map((asset) => asset.path);

        await page.goto(`/${slug}`);
        await expect(page.getByText("Ana", { exact: true }).first()).toBeVisible();
        expect(await page.locator("[data-beat]").evaluateAll((frames) => frames.map((frame) => ({
          beat: frame.getAttribute("data-beat"),
          surface: frame.getAttribute("data-surface-role"),
          headings: Array.from(frame.querySelectorAll("h1, h2, h3"), (heading) => heading.textContent),
        })))).toEqual(previewFrames);
        await expect(page.locator('[data-beat="moments"] .shared-runtime__countdown')).toHaveCount(1);
        await expect(page.locator('[data-beat="venue"]').getByRole("link", { name: "Cómo llegar" })).toHaveCount(1);
        await expect(page.locator('[data-beat="response"]').getByRole("link", { name: "Confirmar por WhatsApp" })).toHaveCount(1);
        await expect(page.locator('[data-beat="welcome"], [data-beat="reflection"], .shared-runtime__narrative')).toHaveCount(0);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expect(page.getByRole("link", { name: "Cómo llegar" })).toHaveAttribute(
          "href",
          "https://maps.google.com/?q=La+Mansion",
        );
        const rsvp = page.getByRole("link", { name: "Confirmar por WhatsApp" });
        await expect(rsvp).toHaveAttribute("href", "https://wa.me/573001234567?text=Hola%2C%20soy%20%5BTu%20nombre%5D.%20Quiero%20confirmar%20mi%20asistencia%20a%20XV%20de%20Ana.");
        await rsvp.focus();
        await expect(rsvp).toBeFocused();

        await page.emulateMedia({ reducedMotion: "reduce" });
        mkdirSync("docs/qa/issue-217", { recursive: true });
        for (const viewport of [
          { width: 320, height: 844 },
          { width: 390, height: 844 },
          { width: 768, height: 1024 },
          { width: 1440, height: 900 },
        ]) {
          await page.setViewportSize(viewport);
          await page.goto(`/${slug}`);
          await expect(page.getByText("Ana", { exact: true }).first()).toBeVisible();
          await expect(page.locator(".shared-runtime__invitation")).toHaveCount(0);
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
          await page.keyboard.press("Tab");
          await expect(page.getByRole("link", { name: "Cómo llegar" })).toBeFocused();
          await page.keyboard.press("Tab");
          await expect(page.getByRole("link", { name: "Confirmar por WhatsApp" })).toBeFocused();
          expect(await page.getByRole("link", { name: "Confirmar por WhatsApp" }).evaluate((element) => getComputedStyle(element).outlineStyle)).toBe("solid");
          await page.screenshot({ path: `docs/qa/issue-217/publication-${direction.world}-${viewport.width}.png`, fullPage: true });
        }

        await page.goto(`/i/${slug}?invitacion=qa-token`);
        await expect(page).toHaveURL(new RegExp(`/${slug}\\?invitacion=qa-token$`));
        await expect(page.getByText("Ana", { exact: true }).first()).toBeVisible();

        expect((await service.from("project_briefs").update({
          revision: 2,
          summary: "La dirección creativa cambió",
        }).eq("project_id", projectId)).error).toBeNull();
        await page.goto(`/admin/projects/${projectId}?tab=diseno`);
        await expect(page.getByText("Desactualizada", { exact: true })).toBeVisible();
        await expect(page.getByRole("button", { name: "Regenerar configuración" })).toBeVisible();
        // Staleness revokes the approval for the next publish, never the
        // already-published public snapshot.
        await page.goto(`/${slug}`);
        await expect(page.getByText("Ana", { exact: true }).first()).toBeVisible();

        // A Shared Runtime row with a bad snapshot must 404 even if a valid
        // legacy config is present: project_mode owns dispatch.
        expect((await service.from("events").update({
          published_runtime: { invalid: true },
          published_config: buildPublishableConfig("No usar fallback", { event: { slug } }),
        }).eq("project_id", projectId)).error).toBeNull();
        const invalidSnapshotResponse = await page.goto(`/${slug}`);
        expect(invalidSnapshotResponse?.status()).toBe(404);
      } finally {
        if (runtimePaths.length) await service.storage.from("runtime-assets").remove(runtimePaths);
        await service.storage.from("project-assets").remove([sourcePath]);
        if (requestId) await service.from("service_requests").delete().eq("id", requestId);
        await service.from("projects").delete().eq("id", projectId);
        if (orderId) await service.from("orders").delete().eq("id", orderId);
        if (customerId) await service.from("customers").delete().eq("id", customerId);
      }
    });
  }
});
