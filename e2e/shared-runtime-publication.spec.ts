import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loginAsAdmin } from "./helpers/auth";
import { makeRunId } from "./helpers/naming";
import { loadTestEnv } from "../tests/helpers/test-env";

test.describe("Shared Runtime publication", () => {
  test("builds from project sources and exposes only the valid /i snapshot", async ({ page }) => {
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

    const packageResult = await service
      .from("packages")
      .select("id")
      .eq("slug", "basico")
      .single();
    expect(packageResult.error).toBeNull();
    const assignment = await service
      .from("package_templates")
      .select("package_id, template_id")
      .eq("package_id", packageResult.data!.id)
      .limit(1)
      .single();
    expect(assignment.error).toBeNull();
    const template = await service
      .from("templates")
      .select("definition_ref")
      .eq("id", assignment.data!.template_id)
      .single();
    expect(template.error).toBeNull();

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
        .insert({ customer_id: customerId, package_id: assignment.data!.package_id, total: 0 })
        .select("id")
        .single();
      expect(order.error).toBeNull();
      orderId = order.data!.id;

      expect((await service.from("projects").insert({
        id: projectId,
        customer_id: customerId,
        order_id: orderId,
        package_id: assignment.data!.package_id,
        template_id: assignment.data!.template_id,
        slug,
        status: "approved",
      })).error).toBeNull();

      expect((await service.from("events").insert({
        project_id: projectId,
        slug: `${slug}-event`,
        name: "XV de Ana",
        type: "xv",
        template: template.data!.definition_ref,
        status: "draft",
        form_answers: {
          type: "xv",
          xvDisplayName: "Ana",
          xvDate: "2026-10-03",
          hasReligiousCeremony: "no",
          receptionVenue: "La Mansión",
          receptionAddress: "Santa Elena",
          receptionTime: "19:00",
          xvRsvpPhone: "+57 300 123 4567",
          xvRsvpDeadline: "2026-10-01",
          xvTextMode: "novi_proposes",
        },
      })).error).toBeNull();

      expect((await service.from("project_briefs").insert({
        project_id: projectId,
        definition_id: "brief-v2",
        definition_version: 2,
        revision: 1,
        title: "XV de Ana",
        summary: "Una noche especial",
        content: { visualPreferences: ["floral"], palette: ["tierra"], typography: "serif" },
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
      })).error).toBeNull();

      await loginAsAdmin(page);
      await page.goto(`/admin/projects/${projectId}`);
      await page.getByRole("button", { name: "Construir y publicar invitación" }).click();
      await expect(page.getByRole("status")).toHaveText("Invitación Shared Runtime publicada.");
      await expect(page.getByRole("link", { name: `Abrir /i/${slug}` })).toBeVisible();

      const event = await service
        .from("events")
        .select("status, runtime_draft, published_runtime")
        .eq("project_id", projectId)
        .single();
      expect(event.error).toBeNull();
      expect(event.data?.status).toBe("published");
      expect(event.data?.runtime_draft).toMatchObject({
        provenance: { sources: { facts: {}, brief: { revision: 1 }, assets: { count: 1 } } },
        assets: [{ assetId: expect.any(String) }],
      });
      expect(event.data?.published_runtime).toMatchObject({
        provenance: { sources: { facts: {}, brief: { revision: 1 }, assets: { count: 1 } } },
        assets: [{ path: expect.stringMatching(/^runtime\//) }],
        capabilities: expect.arrayContaining(["rsvp-whatsapp"]),
        rsvp: {
          channel: "whatsapp",
          phone: "573001234567",
          message: "Quiero confirmar mi asistencia a XV de Ana.",
          deadline: "2026-10-01",
        },
      });
      expect(JSON.stringify(event.data?.published_runtime)).not.toContain(sourcePath);
      runtimePaths = ((event.data?.published_runtime as { assets?: Array<{ path: string }> })?.assets ?? []).map((asset) => asset.path);

      await page.goto(`/i/${slug}`);
      await expect(page.getByText("Ana", { exact: true }).first()).toBeVisible();
      const rsvp = page.getByRole("link", { name: "Confirmar por WhatsApp" });
      await expect(rsvp).toBeVisible();
      await expect(rsvp).toHaveAttribute("href", expect.stringContaining("https://wa.me/573001234567?text="));
      await expect(rsvp).not.toHaveAttribute("href", expect.stringContaining("invitacion"));
    } finally {
      if (runtimePaths.length) await service.storage.from("runtime-assets").remove(runtimePaths);
      await service.storage.from("project-assets").remove([sourcePath]);
      await service.from("projects").delete().eq("id", projectId);
      if (orderId) await service.from("orders").delete().eq("id", orderId);
      if (customerId) await service.from("customers").delete().eq("id", customerId);
    }
  });
});
