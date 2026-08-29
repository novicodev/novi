import { describe, expect, it } from "vitest";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProjectEventCorrection } from "./ProjectEventCorrection";
import { dropSupersededFields } from "@/lib/onboarding/filter";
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
  it("shows the read-only form_answers view with the original answers", () => {
    const html = renderPanel();
    expect(html).toContain('data-testid="correction-panel"');
    expect(html).toContain("Respuestas guardadas");
    // The canonical tree is displayed verbatim (key: value rows).
    expect(html).toContain("guestCount");
    expect(html).toContain("120");
    expect(html).toContain("Ana y Luis");
    expect(html).toContain("Salón Central");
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