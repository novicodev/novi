import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { serviceClient, uniqueSlug } from "./helpers";

describe("InvitationConfigV1 approval invalidation", () => {
  const service = serviceClient();
  const projectId = crypto.randomUUID();
  const actorId = crypto.randomUUID();
  const fingerprint = "a".repeat(64);
  const slug = uniqueSlug("config-lifecycle");
  let customerId: string;
  let orderId: string;
  let basicPackageId: string;
  let premiumPackageId: string;

  async function resetApproval() {
    const result = await service.from("events").update({
      runtime_draft_stale: false,
      runtime_approved_fingerprint: fingerprint,
      runtime_approved_at: new Date().toISOString(),
      runtime_approved_by: actorId,
      runtime_approval_policy: "manual",
    }).eq("project_id", projectId);
    if (result.error) throw new Error(result.error.message);
  }

  async function expectInvalidated() {
    const event = await service
      .from("events")
      .select("runtime_draft_stale, runtime_approved_fingerprint, runtime_approved_at, runtime_approved_by, runtime_approval_policy, runtime_published_fingerprint")
      .eq("project_id", projectId)
      .single();
    expect(event.error).toBeNull();
    expect(event.data).toMatchObject({
      runtime_draft_stale: true,
      runtime_approved_fingerprint: null,
      runtime_approved_at: null,
      runtime_approved_by: null,
      runtime_approval_policy: null,
      runtime_published_fingerprint: fingerprint,
    });
  }

  beforeAll(async () => {
    const packageResult = await service.from("packages").select("id").eq("slug", "basico").single();
    if (packageResult.error) throw new Error(packageResult.error.message);
    basicPackageId = packageResult.data.id;
    const premiumResult = await service.from("packages").select("id").eq("slug", "premium").single();
    if (premiumResult.error) throw new Error(premiumResult.error.message);
    premiumPackageId = premiumResult.data.id;
    const customer = await service
      .from("customers")
      .insert({ name: "Lifecycle Integration", email: `${slug}@example.com` })
      .select("id")
      .single();
    if (customer.error) throw new Error(customer.error.message);
    customerId = customer.data.id;
    const order = await service
      .from("orders")
      .insert({ customer_id: customerId, package_id: packageResult.data.id, total: 0 })
      .select("id")
      .single();
    if (order.error) throw new Error(order.error.message);
    orderId = order.data.id;

    const project = await service.from("projects").insert({
      id: projectId,
      customer_id: customerId,
      order_id: orderId,
      package_id: packageResult.data.id,
      template_id: null,
      project_mode: "shared-runtime",
      slug,
      status: "approved",
    });
    if (project.error) throw new Error(project.error.message);
    const event = await service.from("events").insert({
      project_id: projectId,
      slug: `${slug}-event`,
      name: "XV de Ana",
      type: "xv",
      form_answers: { type: "xv" },
      runtime_draft: {},
      runtime_draft_fingerprint: fingerprint,
      runtime_draft_stale: false,
      runtime_approved_fingerprint: fingerprint,
      runtime_approved_at: new Date().toISOString(),
      runtime_approved_by: actorId,
      runtime_approval_policy: "manual",
      runtime_published_fingerprint: fingerprint,
    });
    if (event.error) throw new Error(event.error.message);
    const brief = await service.from("project_briefs").insert({
      project_id: projectId,
      definition_id: "brief-v3",
      definition_version: 3,
      revision: 1,
      title: "Ana",
      content: { world: "jardin_encantado" },
    });
    if (brief.error) throw new Error(brief.error.message);

    // The insert itself is a canonical-source mutation, so establish the
    // approved fixture after all sources exist.
    await resetApproval();
  });

  afterAll(async () => {
    await service.from("projects").delete().eq("id", projectId);
    await service.from("orders").delete().eq("id", orderId);
    await service.from("customers").delete().eq("id", customerId);
  });

  it("invalidates approval when the brief changes", async () => {
    const changed = await service.from("project_briefs").update({
      revision: 2,
      summary: "Otra dirección",
    }).eq("project_id", projectId);
    expect(changed.error).toBeNull();
    await expectInvalidated();
  });

  it("invalidates approval when canonical facts change", async () => {
    await resetApproval();
    const changed = await service.from("events").update({
      form_answers: { type: "xv", xvDisplayName: "Ana María" },
    }).eq("project_id", projectId);
    expect(changed.error).toBeNull();
    await expectInvalidated();
  });

  it("invalidates approval when an authorized runtime asset is added", async () => {
    await resetApproval();
    const changed = await service.from("project_assets").insert({
      project_id: projectId,
      storage_path: `${projectId}/assets/hero.png`,
      filename: "hero.png",
      mime_type: "image/png",
      byte_size: 1,
      purpose: "invitation",
      usage_consent_at: new Date().toISOString(),
      asset_intent: "hero",
      approved_alt: "Retrato de Ana",
    });
    expect(changed.error).toBeNull();
    await expectInvalidated();
  });

  it("invalidates approval when commercial access changes", async () => {
    await resetApproval();
    const changed = await service.from("projects").update({ package_id: premiumPackageId }).eq("id", projectId);
    expect(changed.error).toBeNull();
    await expectInvalidated();
    await service.from("projects").update({ package_id: basicPackageId }).eq("id", projectId);
  });
});
