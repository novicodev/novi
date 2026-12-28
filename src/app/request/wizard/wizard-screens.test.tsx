import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SectionScreen } from "./SectionScreen";
import { SuccessView } from "./SuccessView";
import { TypeScreen } from "./TypeScreen";

/**
 * Wizard screen rendering (WU-2, tasks 2.4/2.5/2.7/2.8 — public R1/R2/R4).
 *
 * The screens are THIN composition over the pure wizard lib (cards, definition
 * pipeline, validation — all RED-driven in wizard.test.ts / filter.test.ts);
 * these render tests pin the USER-VISIBLE contract: the five type cards with
 * stable e2e testids, capability/supersede-driven field visibility in each
 * section, and the public submission confirmation.
 *
 * Screens are presentational (the shell owns the zustand store) so the static
 * render tests drive them with explicit props.
 */

const noop = () => {};

const CUSTOMER = { name: "Ana Pérez", email: "ana@example.com", phone: "+54 9 11 5555-0101" };

describe("TypeScreen", () => {
  it("renders the five visual cards with stable e2e testids", () => {
    const html = renderToStaticMarkup(<TypeScreen onSelect={noop} />);
    for (const id of ["boda", "cumpleanos", "xv", "bautizo", "otro"]) {
      expect(html).toContain(`data-testid="type-card-${id}"`);
    }
    for (const label of ["Boda", "Cumpleaños", "XV años", "Bautizo", "Otro"]) {
      expect(html).toContain(label);
    }
  });
});

describe("SectionScreen — field visibility from the wizard definition", () => {
  it('"Lo esencial" (boda + rsvp): coupleNames visible, superseded celebrant + other section hidden', () => {
    const html = renderToStaticMarkup(
      <SectionScreen
        sectionId="event-essentials"
        eventType="boda"
        capabilities={["rsvp"]}
        initialAnswers={{}}
        initialCustomer={CUSTOMER}
        onCommit={noop}
        onCustomer={noop}
        onNext={noop}
        onBack={noop}
      />,
    );
    // Boda delta field renders…
    expect(html).toContain("Nombres de los novios");
    // …the superseded base field does NOT (A.celebrant vs C.protagonists drift).
    expect(html).not.toContain("Nombre del evento o protagonistas");
    // Group-B fields belong to the other screen.
    expect(html).not.toContain("Anfitriones");
    expect(html).toContain("Fecha");
    expect(html).not.toContain("Tu nombre completo");
  });

  it('"Información" (Básico — rsvp only): gated fields hidden, ungated content stays', () => {
    const html = renderToStaticMarkup(
      <SectionScreen
        sectionId="content-details"
        eventType="boda"
        capabilities={["rsvp"]}
        initialAnswers={{}}
        initialCustomer={CUSTOMER}
        onCommit={noop}
        onCustomer={noop}
        onNext={noop}
        onBack={noop}
      />,
    );
    expect(html).toContain("Confirmación de asistencia (RSVP)");
    expect(html).not.toContain("Anfitriones");
    expect(html).not.toContain("Código de vestimenta");
    expect(html).not.toContain("Regalos o mesa de regalos");
    expect(html).not.toContain("Mensaje");
    expect(html).not.toContain("Bienvenida");
  });

  it('"Información" (Premium): capability-gated fields become visible', () => {
    const html = renderToStaticMarkup(
      <SectionScreen
        sectionId="content-details"
        eventType="boda"
        capabilities={["rsvp", "hosts", "dress_code", "gifts"]}
        initialAnswers={{}}
        initialCustomer={CUSTOMER}
        onCommit={noop}
        onCustomer={noop}
        onNext={noop}
        onBack={noop}
      />,
    );
    for (const label of [
      "¿Cómo quieres que se vistan tus invitados?",
      "¿Qué quieren contar sobre los regalos?",
      "Confirmación de asistencia (RSVP)",
    ]) {
      expect(html).toContain(label);
    }
  });

  it("keeps a legacy XV free-text answer selected beside the new visual choices", () => {
    const html = renderToStaticMarkup(
      <SectionScreen
        sectionId="xv-content"
        eventType="xv"
        capabilities={["dress_code", "gifts"]}
        initialAnswers={{ xvDressCode: "Elegante con tenis", xvGifts: "Aporte para el viaje" }}
        initialCustomer={CUSTOMER}
        onCommit={noop}
        onCustomer={noop}
        onNext={noop}
        onBack={noop}
      />,
    );

    expect(html).toContain("Elegante con tenis");
    expect(html).toContain("Aporte para el viaje");
    expect(html).toContain("Respuesta guardada anteriormente");
    expect(html.match(/data-selected="true"/g)).toHaveLength(2);
  });
});

describe("SuccessView", () => {
  it("confirms receipt without exposing internal draft details", () => {
    const html = renderToStaticMarkup(
      <SuccessView
        result={{
          success: true,
          data: { projectId: "p-1", slug: "ana-perez-boda", secureDraftLink: "/ana-perez-boda" },
        }}
      />,
    );
    expect(html).toContain('data-testid="submission-success"');
    expect(html).toContain("¡Recibimos tu solicitud!");
    expect(html).toContain("dos rondas de ajustes");
    expect(html).not.toContain("ana-perez-boda");
    expect(html).not.toContain("borrador");
    expect(html).not.toContain("href=");
  });
});
