import { describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("./DesignPanel", () => ({ DesignPanel: ({ draft }: { draft: unknown }) => <div>stub-design-panel {draft ? Object.values(draft).join("|") : "sin-borrador"}</div> }));
vi.mock("./ProductionSettings", () => ({ ProductionSettings: () => <div>stub-production-settings</div> }));
vi.mock("./RuntimeActions", () => ({ RuntimeActions: () => <div>stub-runtime-actions</div> }));
vi.mock("./SendToReviewButton", () => ({ SendToReviewButton: () => <div>stub-send-to-review</div> }));
vi.mock("./PaymentSection", () => ({ PaymentSection: () => <div>stub-payment-section</div> }));
vi.mock("./OnboardingAccessSection", () => ({ OnboardingAccessSection: () => <div>stub-onboarding-access</div> }));
vi.mock("./InternalGrantsForm", () => ({ InternalGrantsForm: () => <div>stub-internal-grants</div> }));
vi.mock("./AssetSection", () => ({ AssetSection: () => <div>stub-asset-section</div> }));
vi.mock("./ClientInformation", () => ({ ClientInformation: ({ correctionHref }: { correctionHref?: string }) => <div>stub-client-information {correctionHref}</div> }));
vi.mock("./OrganizerAccessSection", () => ({ OrganizerAccessSection: () => <div>stub-organizer-access</div> }));
vi.mock("@/components/guests/MintGuestsForm", () => ({ MintGuestsForm: ({ eventId }: { eventId: string }) => <div>stub-mint-guests {eventId}</div> }));
vi.mock("@/components/guests/CopyLinkButton", () => ({ CopyLinkButton: ({ link }: { link: string }) => <div>stub-copy-link {link}</div> }));
vi.mock("@/components/guests/GuestStatusToggle", () => ({ GuestStatusToggle: ({ guestId, status }: { guestId: string; status: string }) => <div>stub-status-toggle {guestId} {status}</div> }));
vi.mock("@/app/(admin)/admin/events/[id]/edit/ProjectEventCorrection", () => ({ ProjectEventCorrection: ({ eventId }: { eventId: string }) => <div>stub-correction {eventId}</div> }));

import { ProjectWorkspaceTabs } from "./ProjectWorkspaceTabs";

type Props = ComponentProps<typeof ProjectWorkspaceTabs>;

const base: Props = {
  tab: "resumen",
  project: { id: "p1", slug: "ana-luis", status: "ready" },
  event: {
    id: "e1", slug: "ana-luis", name: "Ana y Luis", status: "draft",
    hasPublishedRuntime: false, hasRuntimeDraft: false, runtimeRelease: null, runtimeRevision: 0, runtimeDraftStale: true, runtimeLifecycle: "none" as never,
  },
  brief: null,
  indicators: { project: { status: "ready", valid: true, label: "Listo" }, event: { status: "draft", label: "Borrador" }, diverged: false, summary: "" } as never,
  customerName: "Ana Pérez",
  packageName: "Base",
  templateName: "Rosa ceremonial",
  derivedConfig: null,
  delivery: { label: "Novi", detail: "Release: rosa@1", evidence: null },
  commercialError: null,
  effectiveCapabilities: [],
  xvGifts: null,
  simpleProduction: false,
  activationEvidence: null,
  activationError: null,
  onboarding: null,
  onboardingError: null,
  agreedTotal: 300000,
  paymentSummary: { paidAmount: 100000, balance: 200000 } as never,
  paymentSummaryError: null,
};

const render = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<ProjectWorkspaceTabs {...base} {...overrides} />);

describe("order page tabs (#375)", () => {
  it("links each of the five tabs to its own ?tab= URL and marks the open one", () => {
    const html = render({ tab: "pagos" });
    for (const [id, label] of [["resumen", "Resumen"], ["datos", "Datos y fotos"], ["diseno", "Diseño"], ["pagos", "Pagos"], ["invitados", "Invitados"]]) {
      expect(html).toContain(`href="/admin/projects/p1?tab=${id}"`);
      expect(html).toContain(`>${label}</a>`);
    }
    expect(html).toMatch(/aria-current="page"[^>]*href="\/admin\/projects\/p1\?tab=pagos"|href="\/admin\/projects\/p1\?tab=pagos"[^>]*aria-current="page"/);
    expect(html).not.toMatch(/Tareas|Archivos &amp; Actividad|Implementación/);
  });

  it("Resumen shows the ficha with client, template, total and balance, and folds delivery", () => {
    const html = render();
    expect(html).toContain("Ana Pérez");
    expect(html).toContain("Rosa ceremonial");
    expect(html).toMatch(/300\.000/);
    expect(html).toMatch(/200\.000/);
    expect(html).toMatch(/<details[^>]*>[\s\S]*Destino de entrega[\s\S]*Release: rosa@1[\s\S]*<\/details>/);
    expect(html).not.toContain("stub-payment-section");
    expect(html).not.toContain("stub-correction");
  });

  it("Datos y fotos holds answers, photos, the private form with #activacion and the correction surface", () => {
    const correction = { eventId: "e1" } as never;
    const html = render({ tab: "datos", clientInformation: { success: true, data: null }, assets: [], assetsError: null, correction, correctionError: null });
    expect(html).toContain("stub-client-information #correccion");
    expect(html).toContain("stub-asset-section");
    expect(html).toContain('id="formulario-privado"');
    expect(html).toContain('id="activacion"');
    expect(html).toContain("stub-onboarding-access");
    expect(html).toContain('id="correccion"');
    expect(html).toContain("stub-correction e1");
    expect(html).not.toContain("Brief visual");
  });

  it("Datos y fotos shows a historical brief read-only", () => {
    const brief = { revision: 2, title: "Romántico", summary: "Tonos rosa", content: {}, updated_at: "2026-01-01T00:00:00Z" };
    const html = render({ tab: "datos", brief, clientInformation: { success: true, data: null }, assets: [], assetsError: null, correction: null, correctionError: null });
    expect(html).toContain("Brief visual");
    expect(html).toContain("Romántico");
    expect(html).not.toContain("Editar brief");
  });

  it("Pagos holds the payment section and internal grants", () => {
    const html = render({ tab: "pagos", paymentHistory: [], paymentHistoryError: null, paymentConfiguration: null });
    expect(html).toContain("stub-payment-section");
    expect(html).toContain("stub-internal-grants");
  });

  it("Diseño keeps the current production block under #produccion", () => {
    const html = render({ tab: "diseno", assets: [], assetsError: null });
    expect(html).toContain('id="produccion"');
    expect(html).toContain("stub-production-settings");
    expect(html).toContain("stub-runtime-actions");
    expect(html).not.toContain("stub-design-panel");
    expect(html).not.toContain("/admin/events/e1/edit");
  });

  it("Diseño links legacy events to their editor (#377)", () => {
    expect(render({ tab: "diseno", legacyEvent: true })).toContain('href="/admin/events/e1/edit"');
  });

  it("Diseño hands the pilot panel the exact saved revision (#377)", () => {
    const event = { ...base.event!, hasRuntimeDraft: true, runtimeRelease: { implementationKey: "rosa-ceremonial", version: 1 }, runtimeRevision: 7, runtimeDraftStale: false };
    const html = render({ tab: "diseno", simpleProduction: true, event });
    expect(html).toContain("stub-design-panel 7|rosa-ceremonial@1|false|false");
    expect(html).not.toContain("stub-runtime-actions");
    expect(render({ tab: "diseno", simpleProduction: true })).toContain("stub-design-panel sin-borrador");
  });

  it("Invitados explains RSVP by WhatsApp without the guest extra", () => {
    const html = render({ tab: "invitados", organizerAccount: null, organizerError: null });
    expect(html).toContain("WhatsApp");
    expect(html).not.toContain("stub-organizer-access");
  });
});

describe("Invitados tab (#376)", () => {
  const guestList = {
    success: true as const,
    data: {
      rows: [
        { id: "g1", name: "Familia Gómez", status: "confirmed", email: null, phone: "3001234567", link: "http://localhost:3000/ana-luis?invitacion=t1" },
        { id: "g2", name: "Tía Rosa", status: "pending", email: null, phone: null, link: "http://localhost:3000/ana-luis?invitacion=t2" },
      ] as never,
      counts: { pending: 1, confirmed: 1, declined: 0, total: 2 },
    },
  };

  it("with guestManagement creates guests, copies links and changes status from the tab", () => {
    const html = render({ tab: "invitados", effectiveCapabilities: ["guestManagement"], guestList, organizerAccount: null, organizerError: null });
    expect(html).toContain("stub-organizer-access");
    expect(html).toContain("stub-mint-guests e1");
    expect(html).toContain("Familia Gómez");
    expect(html).toContain("stub-copy-link http://localhost:3000/ana-luis?invitacion=t1");
    expect(html).toContain("stub-status-toggle g2 pending");
    expect(html).toContain("Confirmados: 1");
    expect(html).not.toContain("/admin/events/e1/guests");
    expect(html).not.toContain("WhatsApp");
  });

  it("with guestManagement and no guests yet shows the empty state next to the form", () => {
    const html = render({ tab: "invitados", effectiveCapabilities: ["guestManagement"], guestList: { success: true, data: { rows: [], counts: { pending: 0, confirmed: 0, declined: 0, total: 0 } } } });
    expect(html).toContain("stub-mint-guests e1");
    expect(html).toContain("Aún no hay invitados");
  });

  it("shows the load error instead of the list when the guests cannot be read", () => {
    const html = render({ tab: "invitados", effectiveCapabilities: ["guestManagement"], guestList: { success: false, error: "boom" } });
    expect(html).toContain("Error al cargar invitados: boom");
    expect(html).not.toContain("stub-status-toggle");
  });

  it("without the extra explains RSVP by WhatsApp and shows no guest actions", () => {
    const html = render({ tab: "invitados", guestList: guestList as never });
    expect(html).toContain("el RSVP va por WhatsApp");
    expect(html).not.toContain("stub-mint-guests");
    expect(html).not.toContain("stub-copy-link");
    expect(html).not.toContain("stub-status-toggle");
    expect(html).not.toContain("Familia Gómez");
  });

  it("Resumen sends guest management to the Invitados tab", () => {
    const html = render({ effectiveCapabilities: ["guestManagement"] });
    expect(html).toContain('href="/admin/projects/p1?tab=invitados"');
    expect(html).not.toContain("/admin/events/e1/guests");
  });
});
