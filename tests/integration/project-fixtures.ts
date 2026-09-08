import type { SupabaseClient } from "@supabase/supabase-js";
import { uniqueSlug } from "./helpers";

export interface FixtureCommercialRefs {
  customerId: string;
  orderId: string;
  packageId: string;
  templateId: string;
}

export async function createFixtureCommercialRefs(service: SupabaseClient, base: string): Promise<FixtureCommercialRefs> {
  const { data: packageRow, error: packageError } = await service.from("packages").select("id").limit(1).single();
  if (packageError || !packageRow) throw new Error(`fixture package: ${packageError?.message}`);
  const { data: templateRow, error: templateError } = await service.from("templates").select("id").limit(1).single();
  if (templateError || !templateRow) throw new Error(`fixture template: ${templateError?.message}`);
  const nonce = crypto.randomUUID();
  const { data: customer, error: customerError } = await service.from("customers").insert({ name: `Fixture ${base}`, email: `${nonce}@novi.test` }).select("id").single();
  if (customerError || !customer) throw new Error(`fixture customer: ${customerError?.message}`);
  const { data: order, error: orderError } = await service.from("orders").insert({ customer_id: customer.id, package_id: packageRow.id, total: 100_000, currency: "COP", status: "draft" }).select("id").single();
  if (orderError || !order) throw new Error(`fixture order: ${orderError?.message}`);
  return { customerId: customer.id, orderId: order.id, packageId: packageRow.id, templateId: templateRow.id };
}

/** Creates an isolated commercial chain; every project owns its order. */
export async function createFixtureProject(
  service: SupabaseClient,
  base: string,
  status = "draft",
): Promise<{ id: string; slug: string }> {
  const refs = await createFixtureCommercialRefs(service, base);
  const slug = uniqueSlug(base);
  const { data: project, error: projectError } = await service.from("projects").insert({
    customer_id: refs.customerId,
    order_id: refs.orderId,
    package_id: refs.packageId,
    template_id: refs.templateId,
    status,
    slug,
  }).select("id, slug").single();
  if (projectError || !project) throw new Error(`fixture project: ${projectError?.message}`);
  return project;
}
