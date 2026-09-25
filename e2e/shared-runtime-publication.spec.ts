import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loginAsAdmin } from "./helpers/auth";
import { makeRunId } from "./helpers/naming";
import { loadTestEnv } from "../tests/helpers/test-env";
import { buildPublishableConfig } from "../tests/helpers/invitation-fixtures";

test.describe("InvitationConfigV1 publication", () => {
  test("generates, previews, approves, and publishes the exact configuration", async ({ page }) => {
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
        .insert({ customer_id: customerId, package_id: packageResult.data!.id, total: 0 })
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

      expect((await service.from("events").insert({
        project_id: projectId,
        slug: `${slug}-event`,
        name: "XV de Ana",
        type: "xv",
        template: null,
        status: "draft",
        form_answers: {
          type: "xv",
          xvDisplayName: "Ana",
          xvDate: "2027-10-03",
          hasReligiousCeremony: "no",
          receptionVenue: "La Mansión",
          receptionAddress: "Santa Elena",
          receptionTime: "19:00",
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
        content: { world: "jardin_encantado", sensations: ["intima", "delicada"] },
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
      await page.goto(`/admin/projects/${projectId}`);
      await page.getByRole("button", { name: "Generar configuración" }).click();
      await expect(page.getByRole("status")).toHaveText("Configuración generada. Revísala antes de aprobar.");
      await expect(page.getByText("Generada", { exact: true })).toBeVisible();

      const previewHref = await page.getByRole("link", { name: "Previsualizar configuración" }).getAttribute("href");
      const preview = await page.context().newPage();
      await preview.goto(previewHref!);
      await expect(preview.getByText("Ana", { exact: true }).first()).toBeVisible();
      await preview.close();

      await page.getByRole("button", { name: "Aprobar esta configuración" }).click();
      await expect(page.getByRole("status")).toHaveText("Configuración aprobada. Ya puede publicarse.");
      await expect(page.getByText("Aprobada", { exact: true })).toBeVisible();

      await page.getByRole("button", { name: "Publicar configuración aprobada" }).click();
      await expect(page.getByRole("status")).toHaveText("La configuración aprobada quedó publicada.");
      await expect(page.getByRole("link", { name: `Abrir /${slug}` })).toBeVisible();

      const event = await service
        .from("events")
        .select("status, runtime_draft, published_runtime, runtime_draft_fingerprint, runtime_approved_fingerprint, runtime_published_fingerprint, runtime_approval_policy")
        .eq("project_id", projectId)
        .single();
      expect(event.error).toBeNull();
      expect(event.data?.status).toBe("published");
      expect(event.data?.runtime_draft).toMatchObject({
        provenance: { sources: { facts: {}, brief: { revision: 1 }, entitlements: {}, assets: { count: 1 } } },
        assets: [{ assetId: expect.any(String) }],
      });
      expect(event.data?.published_runtime).toMatchObject({
        provenance: { sources: { facts: {}, brief: { revision: 1 }, entitlements: {}, assets: { count: 1 } } },
        assets: [{ path: expect.stringMatching(/^runtime\//) }],
        capabilities: expect.any(Object),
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

      await page.goto(`/i/${slug}?invitacion=qa-token`);
      await expect(page).toHaveURL(new RegExp(`/${slug}\\?invitacion=qa-token$`));
      await expect(page.getByText("Ana", { exact: true }).first()).toBeVisible();

      // A Shared Runtime row with a bad snapshot must 404 even if a valid
      // legacy config is present: project_mode owns dispatch.
      expect((await service.from("events").update({
        published_runtime: { invalid: true },
        published_config: buildPublishableConfig("No usar fallback", { event: { slug } }),
      }).eq("project_id", projectId)).error).toBeNull();
      const invalidSnapshotResponse = await page.goto(`/${slug}`);
      expect(invalidSnapshotResponse?.status()).toBe(404);

      expect((await service.from("project_briefs").update({
        revision: 2,
        summary: "La dirección creativa cambió",
      }).eq("project_id", projectId)).error).toBeNull();
      await page.goto(`/admin/projects/${projectId}`);
      await expect(page.getByText("Desactualizada", { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Regenerar configuración" })).toBeVisible();
      await expect(page.getByRole("link", { name: `Abrir /${slug}` })).toBeVisible();
    } finally {
      if (runtimePaths.length) await service.storage.from("runtime-assets").remove(runtimePaths);
      await service.storage.from("project-assets").remove([sourcePath]);
      await service.from("projects").delete().eq("id", projectId);
      if (orderId) await service.from("orders").delete().eq("id", orderId);
      if (customerId) await service.from("customers").delete().eq("id", customerId);
    }
  });
});
