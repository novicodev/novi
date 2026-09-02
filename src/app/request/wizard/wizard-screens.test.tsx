import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SectionScreen } from "./SectionScreen";
import { SuccessView } from "./SuccessView";
import { TypeScreen } from "./TypeScreen";
import { WizardShell } from "./WizardShell";

/**
 * Wizard screen rendering (WU-2, tasks 2.4/2.5/2.7/2.8 — public R1/R2/R4).
 *
 * The screens are THIN composition over the pure wizard lib (cards, definition
 * pipeline, validation — all RED-driven in wizard.test.ts / filter.test.ts);
 * these render tests pin the USER-VISIBLE contract: the five type cards with
 * stable e2e testids, capability/supersede-driven field visibility in each
 * section, and the success view testids (draft-success/draft-slug/draft-link).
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
  it('"Tu evento" (boda + rsvp): coupleNames visible, superseded celebrant + other section hidden', () => {
    const html = renderToStaticMarkup(
      <SectionScreen
        sectionId="event"
        contact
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
    // Contact block (fixed commercial fields) is present on this screen.
    expect(html).toContain("Tu nombre completo");
    expect(html).toContain("Email");
    expect(html).toContain("Teléfono / WhatsApp");
    // Boda delta field renders…
    expect(html).toContain("Nombres de los novios");
    // …the superseded base field does NOT (A.celebrant vs C.protagonists drift).
    expect(html).not.toContain("Nombre del evento o protagonistas");
    // Group-B fields belong to the other screen.
    expect(html).not.toContain("Anfitriones");
    expect(html).toContain("Fecha");
  });

  it('"Información" (Básico — rsvp only): gated fields hidden, ungated content stays', () => {
    const html = renderToStaticMarkup(
      <SectionScreen
        sectionId="content"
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
    expect(html).toContain("Mensaje");
    expect(html).toContain("Bienvenida");
  });

  it('"Información" (Premium): capability-gated fields become visible', () => {
    const html = renderToStaticMarkup(
      <SectionScreen
        sectionId="content"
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
      "Anfitriones",
      "Código de vestimenta",
      "Regalos o mesa de regalos",
      "Confirmación de asistencia (RSVP)",
    ]) {
      expect(html).toContain(label);
    }
  });
});

describe("SuccessView", () => {
  it("shows the slug + secure draft link with parity testids", () => {
    const html = renderToStaticMarkup(
      <SuccessView
        result={{
          success: true,
          data: { projectId: "p-1", slug: "ana-perez-boda", secureDraftLink: "/ana-perez-boda" },
        }}
      />,
    );
    expect(html).toContain('data-testid="draft-success"');
    expect(html).toContain('data-testid="draft-slug"');
    expect(html).toContain(">/ana-perez-boda</span>");
    expect(html).toContain('data-testid="draft-link"');
    expect(html).toContain('href="/ana-perez-boda"');
  });
});

describe("WizardShell", () => {
  it("opens on the conceptual type screen (first step, no step numbers)", () => {
    const html = renderToStaticMarkup(<WizardShell />);
    expect(html).toContain('data-testid="type-screen"');
    expect(html).toContain("type-card-boda");
    // Conceptual navigation copy — never "Paso N". Linear-append Brief/Assets after Información.
    expect(html).toContain("Tipo de evento");
    expect(html).toContain("Tu evento");
    expect(html).toContain("Información");
    expect(html).toContain("Brief de diseño");
    expect(html).toContain("Assets");
    expect(html).toContain("Revisar");
    expect(html).not.toMatch(/Paso\s*\d/);
  });

  it("renders accessible milestone semantics for the current conceptual screen", () => {
    const html = renderToStaticMarkup(<WizardShell />);
    expect(html).toContain('aria-current="step"');
    expect(html).toContain('data-testid="wizard-milestones"');
  });
});
