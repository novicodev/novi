import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { OnboardingAccessSection } from "./OnboardingAccessSection";
import type { ActivationEvidence } from "@/lib/payments/activationProgress";
import type { ProjectOnboardingAccessRow } from "@/lib/actions/project-onboarding-admin";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/actions/project-onboarding-admin", () => ({
  createProjectOnboardingAccess: vi.fn(), reopenProjectOnboarding: vi.fn(),
  revokeProjectOnboarding: vi.fn(), rotateProjectOnboarding: vi.fn(),
}));
const evidence: ActivationEvidence = { ready: true, guestAllowed: true, accepted: true, cancelled: false, total: 100000, deposit: 50000, confirmedAddons: [], requestedAddons: [], orderUpdatedAt: "2026-11-07T00:00:00Z" };
const initial: ProjectOnboardingAccessRow = { status: "active", revision: 1, last_used_at: null, created_at: evidence.orderUpdatedAt, updated_at: evidence.orderUpdatedAt, completed_at: null, revoked_at: null, rotated_at: null };
function render(status: string, current: ActivationEvidence | null, loadError: string | null = null) {
  return renderToStaticMarkup(<OnboardingAccessSection projectId="test-project" initial={{ ...initial, status }} evidence={current} loadError={loadError} />);
}
function disabled(html: string, label: string) {
  const button = html.match(new RegExp(`<button\\b[^>]*>${label}</button>`));
  expect(button).not.toBeNull();
  return button![0].includes('disabled=""');
}

describe("form actions follow canonical commercial evidence", () => {
  it("blocks rotation after a refund while preserving revocation and the audited exception mechanism", () => {
    const html = render("active", { ...evidence, ready: false });
    expect(disabled(html, "Generar enlace nuevo")).toBe(true);
    expect(disabled(html, "Revocar enlace")).toBe(false);
    expect(html).toContain("condición comercial");
    expect(html).toContain("Registrar excepción de pago");
  });
  it("blocks reopening and rotation of completed access when commercial readiness is false", () => {
    const html = render("completed", { ...evidence, ready: false });
    expect(disabled(html, "Reabrir formulario")).toBe(true);
    expect(disabled(html, "Generar enlace nuevo")).toBe(true);
  });
  it("fails closed for unconfirmed evidence and distinguishes it from a known commercial block", () => {
    for (const current of [null, evidence]) {
      const html = render("completed", current, current ? "Consulta temporalmente no disponible" : null);
      expect(disabled(html, "Reabrir formulario")).toBe(true);
      expect(disabled(html, "Generar enlace nuevo")).toBe(true);
      expect(html).toContain("verificar");
      expect(html).not.toContain("Bloqueado por condición comercial");
    }
  });
  it("preserves historical readiness without requiring modern scope or fabricated payment", () => {
    const historical = { ...evidence, total: null, deposit: null, accepted: false, confirmedAddons: null, ready: true };
    const html = render("completed", historical);
    expect(disabled(html, "Reabrir formulario")).toBe(false);
    expect(disabled(html, "Generar enlace nuevo")).toBe(false);
  });
});
