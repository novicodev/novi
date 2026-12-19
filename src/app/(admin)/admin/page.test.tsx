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
  data = { service_requests: [], projects: [], project_onboarding_access: [], project_activity: [], customers: [], orders: [], events: [] };
  mocks.gate.mockResolvedValue({ authorized: true });
  mocks.commercial.mockResolvedValue({ success: true, data: {} });
  mocks.service.mockImplementation(() => ({ from: (table: string) => {
    const query = { select: () => query, order: () => query, limit: () => query, in: () => query, not: () => query,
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

describe("dashboard as Pedidos (#378)", () => {
  it("shows five counters, one per single order status, each linked to the filtered list", async () => {
    data.projects = [
      { ...project, id: "a", status: "draft", order_id: "o-draft" },
      { ...project, id: "b", status: "draft", order_id: "o-paid" },
      { ...project, id: "c", status: "ready", order_id: null },
      { ...project, id: "d", status: "in_progress", order_id: null },
      { ...project, id: "e", status: "review", order_id: null },
      { ...project, id: "f", status: "approved", order_id: null },
      { ...project, id: "x", status: "ready", order_id: "o-cancel" },
    ];
    data.orders = [{ id: "o-draft", status: "draft" }, { id: "o-paid", status: "deposit_paid" }, { id: "o-cancel", status: "cancelled" }];
    data.events = [{ project_id: "f", status: "published", runtime_draft_fingerprint: null, runtime_published_fingerprint: null }];
    const html = await render();
    const counters = [...html.matchAll(/data-order-status-counter="([a-z_]+)"[^>]*href="([^"]+)"|href="([^"]+)"[^>]*data-order-status-counter="([a-z_]+)"/g)]
      .map((m) => [m[1] ?? m[4], m[2] ?? m[3]]);
    expect(counters).toEqual([
      ["pending_payment", "/admin/projects?filter=pendiente-de-pago"],
      ["collecting_data", "/admin/projects?filter=recopilando-datos"],
      ["in_design", "/admin/projects?filter=en-diseno"],
      ["in_review", "/admin/projects?filter=en-revision"],
      ["published", "/admin/projects?filter=publicada"],
    ]);
    for (const [status, count] of [["pending_payment", 1], ["collecting_data", 1], ["in_design", 2], ["in_review", 1], ["published", 1]] as const) {
      expect(html).toMatch(new RegExp(`data-order-status-counter="${status}"[\\s\\S]*?<p[^>]*data-count[^>]*>${count}</p>`));
    }
    expect(html).not.toContain("Solicitudes por calificar");
    expect(html).not.toContain("Onboardings esperando info");
  });

  it("drops Actividad reciente but keeps Próximos pasos", async () => {
    data.project_activity = [{ id: "act", project_id: "p", actor_kind: "admin", event_type: "task_created", occurred_at: "2020-01-01" }];
    const html = await render();
    expect(html).toContain("Próximos pasos");
    expect(html).not.toContain("Actividad reciente");
    expect(html).not.toContain("Tarea creada");
  });

  it("speaks of Pedidos instead of Proyectos", async () => {
    data.projects = [project];
    const html = await render();
    expect(html).toContain("Ver pedidos");
    expect(html).toContain("Pedido fixture — listo para diseñar");
    expect(html).not.toContain("Ver proyectos");
  });
});
