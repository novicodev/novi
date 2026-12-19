import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminDashboardPage from "./page";

const mocks = vi.hoisted(() => ({ gate: vi.fn(), service: vi.fn(), commercial: vi.fn() }));
vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate: mocks.gate }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => mocks.service(), createServiceRoleClient: mocks.service }));
vi.mock("@/lib/actions/dashboard-commercial-steps", () => ({ getDashboardCommercialSteps: mocks.commercial }));

let data: Record<string, unknown[]>;
let queryError: string | null;
let rowCounts: Record<string, number>;
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("React", React);
  queryError = null;
  rowCounts = {};
  data = { service_requests: [], projects: [], project_onboarding_access: [], project_activity: [], customers: [] };
  mocks.gate.mockResolvedValue({ authorized: true });
  mocks.commercial.mockResolvedValue({ success: true, data: {} });
  mocks.service.mockImplementation(() => ({ from: (table: string) => {
    const query = { select: () => query, order: () => query, limit: () => query, in: () => query,
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: data[table], count: rowCounts[table], error: queryError ? { message: queryError } : null }).then(resolve),
    };
    return query;
  } }));
});
const render = async (steps?: string) => renderToStaticMarkup(await AdminDashboardPage({ searchParams: Promise.resolve({ steps }) }));
const project = { id: "p", slug: "fixture", status: "ready", updated_at: "2020-01-01", customer_id: null };

describe("dashboard recommendation presentation", () => {
  it("keeps ready and waiting work beside another project's commercial error", async () => {
    data.projects = [project, { ...project, id: "broken", slug: "broken" }, { ...project, id: "waiting", slug: "waiting", status: "draft" }];
    data.project_onboarding_access = [{ project_id: "waiting", status: "active", created_at: "2020-01-01" }];
    mocks.commercial.mockResolvedValue({ success: true, data: { broken: { reason: "Por confirmar: información comercial incompleta", destination: "activacion", ctaLabel: "Revisar activación" } } });
    const html = await render("all");
    expect(html).toContain("fixture — listo para diseñar");
    expect(html).toContain("waiting — onboarding esperando");
    expect(html).toContain("Por confirmar: información comercial incompleta");
  });
  it("denies access before constructing privileged dashboard queries", async () => {
    mocks.gate.mockResolvedValue({ authorized: false });
    expect(await render()).toContain("Autorización de administrador requerida");
    expect(mocks.service).not.toHaveBeenCalled();
  });
  it("prioritizes a commercial block over waiting and ready recommendations", async () => {
    data.projects = [project];
    data.project_onboarding_access = [{ project_id: "p", status: "active", created_at: "2020-01-01" }];
    mocks.commercial.mockResolvedValue({ success: true, data: { p: { reason: "Falta $30.000 para iniciar", destination: "pagos", ctaLabel: "Ver Pagos" } } });
    const html = await render();
    expect(html).toContain("Falta $30.000 para iniciar");
    expect(html).toContain("/admin/projects/p?tab=pagos");
    expect(html).not.toContain("— listo para diseñar");
    expect(html).not.toContain("— onboarding esperando");
  });
  it("sends the activation step to the private form in Datos y fotos (#375)", async () => {
    data.projects = [project];
    mocks.commercial.mockResolvedValue({ success: true, data: { p: { reason: "Formulario sin habilitar", destination: "activacion", ctaLabel: "Habilitar formulario" } } });
    const html = await render();
    expect(html).toContain("/admin/projects/p?tab=datos#activacion");
  });
  it("preserves an explicit retry notice instead of empty or optimistic recommendations on failure", async () => {
    data.projects = [project];
    mocks.commercial.mockResolvedValue({ success: false, error: "No disponible: acceso" });
    const html = await render();
    expect(html).toContain("No disponible: acceso");
    expect(html).toContain("Reintentar");
    expect(html).not.toContain("Todo al día");
    expect(html).not.toContain("— listo para diseñar");
    queryError = "Offline";
    expect(await render()).toContain("Error al cargar el dashboard: Offline");
  });
  it("does not report an empty queue when the database truncates the project list", async () => {
    rowCounts.projects = 1001;
    const html = await render();
    expect(html).toContain("lista parcial");
    expect(html).not.toContain("Todo al día");
  });
  it("keeps the oldest first and offers all remaining recommendations within the same section", async () => {
    data.service_requests = Array.from({ length: 7 }, (_, i) => ({
      id: `r${i}`, contact_name: `Client${i}`, event_type: "boda", status: "qualified", project_id: null,
      created_at: `2020-01-0${i + 1}`,
    }));
    const html = await render();
    expect(html).toContain("Ver todos (2 más)");
    expect(html).not.toContain("Client5");
    expect(html.indexOf("Client0")).toBeLessThan(html.indexOf("Client4"));
    const full = await render("all");
    expect(full).toContain("Client6");
    expect(full).toContain("Mostrar primeros 5");
  });
});
