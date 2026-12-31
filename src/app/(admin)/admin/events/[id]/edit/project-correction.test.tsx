import { describe, expect, it } from "vitest";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProjectEventCorrection } from "./ProjectEventCorrection";
import { dropSupersededFields, resolveFormDefinition } from "@/lib/onboarding/filter";
import { evaluateRoute } from "@/lib/onboarding/graph";
import { getEventFormDefinition } from "@/lib/onboarding/registry";
import { buildCorrectedEventState } from "@/lib/onboarding/correction";
import type { AnswersTree } from "@/lib/onboarding/types";

/**
 * WU-3 admin correction surface (design D8, invitation-editor R1.1/R2):
 * read-only `form_answers` view (empty-state for pre-onboarding '{}' drafts),
 * editable structured + B answers rendered from the registry via the shared
 * `AnswerField` (supersede-masked definition — boda shows coupleNames, never
 * the base celebrant), the "Guardar corrección" action, and the read-only
 * derived `invitation_config` display (the transform output — never editable:
 * form ≠ editor, no second editor).
 */

const bodaFields = dropSupersededFields(getEventFormDefinition("boda"));

const initialAnswers = {
  type: "boda",
  coupleNames: "Ana y Luis",
  date: "2030-06-15",
  location: "Salón Central",
  guestCount: "120",
  message: "Los esperamos",
} satisfies AnswersTree;

const identity = { name: "Ana y Luis", slug: "ana-perez-boda" };

const displayConfig = buildCorrectedEventState({
  eventType: "boda",
  templateKey: "basic-event-v1",
  answers: initialAnswers,
  eventIdentity: identity,
}).invitation_config;

function renderPanel(overrides: Partial<ComponentProps<typeof ProjectEventCorrection>> = {}) {
  return renderToStaticMarkup(
    <ProjectEventCorrection
      eventId="event-1"
      eventType="boda"
      fields={bodaFields}
      initialAnswers={initialAnswers}
      initialConfig={displayConfig}
      eventName={identity.name}
      {...overrides}
    />,
  );
}

describe("ProjectEventCorrection — admin correction surface (WU-3, D8)", () => {
  it("shows received answers with registry labels instead of internal keys", () => {
    const html = renderPanel();
    expect(html).toContain('data-testid="correction-panel"');
    expect(html).toContain("Respuestas recibidas");
    expect(html).toContain("120");
    expect(html).toContain("Ana y Luis");
    expect(html).toContain("Salón Central");
    const answerSummary = html.slice(
      html.indexOf('data-testid="correction-answers"'),
      html.indexOf("<form"),
    );
    expect(answerSummary).toContain("Cantidad de invitados");
    expect(answerSummary).not.toContain(">guestCount<");
  });

  it("renders only the active XV definition and hides compatibility-only fields", () => {
    const xvAnswers = {
      type: "xv",
      xvDisplayName: "Valentina",
      xvTextMode: "novi_proposes",
      xvGuestInfo: "Una noche inolvidable",
      hasReligiousCeremony: "no",
      xvHasReservedColors: "yes",
      xvReservedColors: "black|pink|gold",
    } satisfies AnswersTree;
    const xvDefinition = resolveFormDefinition("xv", ["dress_code", "gifts", "rsvp"]);
    const xvRoute = evaluateRoute(xvDefinition, xvAnswers);
    const xvSectionIds = new Set(
      xvRoute.path.map((nodeId) => xvDefinition.graph?.nodes.find((node) => node.id === nodeId)?.sectionId ?? nodeId),
    );
    const xvFields = {
      ...xvDefinition,
      sections: xvDefinition.sections.filter((section) => xvSectionIds.has(section.id)),
    };
    const xvConfig = buildCorrectedEventState({
      eventType: "xv",
      templateKey: "basic-event-v1",
      answers: xvAnswers,
      eventIdentity: { name: "Valentina", slug: "valentina-xv" },
      capabilities: ["dress_code", "gifts", "rsvp"],
    }).invitation_config;
    const html = renderToStaticMarkup(
      <ProjectEventCorrection
        eventId="event-xv"
        eventType="xv"
        fields={xvFields}
        initialAnswers={xvAnswers}
        initialConfig={xvConfig}
        eventName="Valentina"
      />,
    );

    expect(html).toContain("La quinceañera");
    expect(html).toContain("El contenido de tu invitación");
    expect(html).toContain("Negro, Rosa, Dorado");
    expect(html).not.toContain("XV legacy");
    expect(html).not.toContain("Nombre del evento o protagonistas");
    expect(html).not.toContain("Lugar de la ceremonia");
  });

  it("renders the editable registry fields (structured + B answers) via AnswerField", () => {
    const html = renderPanel();
    expect(html).toContain("Cantidad de invitados");
    expect(html).toContain("Lugar");
    expect(html).toContain("Fecha");
    expect(html).toContain("Mensaje");
    // Boda supersede: the delta coupleNames renders; the base celebrant does not.
    expect(html).toContain("Nombres de los novios");
    expect(html).not.toContain("Nombre del evento o protagonistas");
  });

  it("renders the read-only derived config display (transform output, never editable)", () => {
    const html = renderPanel();
    expect(html).toContain("Configuración derivada");
    expect(html).toContain("Protagonistas");
    expect(html).toContain("Salón Central");
    // No textarea/input editing the derived config: it is display-only.
    expect(html).not.toContain('data-testid="correction-config-editor"');
  });

  it("embedded in the order page renders only the form, not the answers or the derived config again", () => {
    const html = renderPanel({ embedded: true, onCancel: () => {} });
    expect(html).toContain('data-testid="correction-save"');
    expect(html).toContain("Cancelar");
    expect(html).not.toContain("Respuestas recibidas");
    expect(html).not.toContain("Configuración derivada");
  });

  it("renders the save action", () => {
    const html = renderPanel();
    expect(html).toContain("Guardar corrección");
    expect(html).toContain('data-testid="correction-save"');
  });

  it("degrades gracefully for pre-onboarding drafts with empty answers ('{}')", () => {
    const html = renderPanel({ initialAnswers: {} as AnswersTree });
    expect(html).toContain('data-testid="correction-empty-answers"');
    expect(html).toContain("Sin respuestas");
    // The editable fields and derived display still render (no crash).
    expect(html).toContain("Cantidad de invitados");
    expect(html).toContain("Configuración derivada");
  });
});
import { vi } from "vitest";
vi.mock("server-only", () => ({}));
