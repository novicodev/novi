import "server-only";
import { cache } from "react";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { resolveProjectCommercialAccess } from "@/lib/commercial/project-access";

/**
 * Rows that several loaders of the order page need. React's `cache` gives each
 * page render one read of each; outside a render every call reads again, so an
 * action never sees an old row. The service-role client bypasses RLS: call
 * these only AFTER the caller's own admin gate.
 */

export type OrderRow = {
  total: number | null;
  currency: string;
  deposit_amount: number | null;
  confirmed_addons: string[] | null;
  status: string;
  updated_at: string;
  commercial_snapshot: { delivery?: unknown; variant?: { id?: unknown } | null } | null;
};

export type OrderProjectRow = {
  id: string;
  slug: string;
  status: string;
  project_mode: string | null;
  onboarding_flow: string | null;
  catalog_design_id: string | null;
  order_id: string | null;
  orders: OrderRow | null;
  customers: { name: string | null } | null;
  packages: { name: string | null } | null;
  templates: { name: string | null; definition_ref: string | null } | null;
};

export type OrderEventRow = {
  id: string;
  slug: string;
  name: string;
  status: string;
  type: string | null;
  date: string | null;
  template: string | null;
  form_answers: unknown;
  draft_release: unknown;
  runtime_draft_fingerprint: string | null;
  runtime_draft_stale: boolean | null;
  runtime_revision: number | null;
  runtime_approved_fingerprint: string | null;
  runtime_published_fingerprint: string | null;
  /** The full documents, read only `withDocuments` (Diseño). */
  runtime_draft?: unknown;
  published_runtime?: unknown;
  invitation_config?: unknown;
  draft_config?: unknown;
};

type Read<T> = { data: T | null; error: { message: string } | null };

const PROJECT_COLUMNS = "id, slug, status, project_mode, onboarding_flow, catalog_design_id, order_id, "
  + "orders(total, currency, deposit_amount, confirmed_addons, status, updated_at, commercial_snapshot), "
  + "customers(name), packages(name), templates(name, definition_ref)";
const EVENT_COLUMNS = "id, slug, name, status, type, date, template, form_answers, draft_release:runtime_draft->release, "
  + "runtime_draft_fingerprint, runtime_draft_stale, runtime_revision, runtime_approved_fingerprint, runtime_published_fingerprint";
const EVENT_DOCUMENTS = ", runtime_draft, published_runtime, invitation_config, draft_config";

async function readOne<T>(table: string, columns: string, key: string, projectId: string): Promise<Read<T>> {
  try {
    const { data, error } = await createServiceRoleClient().from(table).select(columns).eq(key, projectId).maybeSingle();
    return { data: data as T | null, error };
  } catch {
    return { data: null, error: { message: "Configuration error" } };
  }
}

export const readOrderProject = cache((projectId: string) =>
  readOne<OrderProjectRow>("projects", PROJECT_COLUMNS, "id", projectId));

export const readOrderEvent = cache((projectId: string, withDocuments: boolean) =>
  readOne<OrderEventRow>("events", withDocuments ? EVENT_COLUMNS + EVENT_DOCUMENTS : EVENT_COLUMNS, "project_id", projectId));

export const readOrderCommercialAccess = cache(async (projectId: string) => {
  const [project, grants] = await Promise.all([
    readOrderProject(projectId),
    createServiceRoleClient().from("project_entitlement_grants").select("entitlement, source").eq("project_id", projectId),
  ]);
  return resolveProjectCommercialAccess(project, grants);
});
