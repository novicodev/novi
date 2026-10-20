import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("server-only", () => ({}));
vi.mock("./components/Countdown", () => ({ Countdown: () => <div>Countdown</div> }));
vi.mock("@/invitations/kit/motion/Reveal", () => ({ Reveal: () => null }));
import Invitation from "./Invitation";
import { compileXvRomantico } from "./compile";
import { xvRomanticoFixtureInput } from "./fixtures";
import { projectXvRomantico } from "./project";
import { RuntimeDraftDocumentSchema, PublishedInvitationDataSchema } from "@/invitations/runtime/schema";
import { fingerprintInvitationConfigDraft } from "@/invitations/runtime/lifecycle";
import { contrastRatio } from "@/invitations/runtime/contrast";

function fixture(reduced = false) {
  const compiled = compileXvRomantico(xvRomanticoFixtureInput(reduced));
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
  return compiled.data;
}
describe("XV romántico release rendering and persistence boundary", () => {
  it("renders abundant and reduced fixtures without changing composition code", () => {
    const a = fixture(); const b = fixture(true);
    const html = (config: typeof a) => renderToStaticMarkup(<Invitation data={projectXvRomantico({ config, assets: [], guest: { name: "Must not leak" } })} />);
    expect(html(a)).toContain('data-beat="transport"');
    expect(html(a)).toContain("Plaza de las Acacias");
    expect(html(a)).toContain("Confirmar por WhatsApp");
    expect(html(b)).not.toMatch(/data-beat="(?:transport|welcome|dress-code|gifts|rsvp)"/);
    expect(html(b)).not.toContain("Lucía");
    expect(html(a)).not.toContain("Must not leak");
    expect(html(b)).toContain("María Alejandra de los Ángeles");
  });
  it("omits the optional address without empty paragraphs or invented content", () => {
    const input = xvRomanticoFixtureInput();
    delete input.correctedAnswers.transportAddress;
    const compiled = compileXvRomantico(input);
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
    const html = renderToStaticMarkup(<Invitation data={projectXvRomantico({ config: compiled.data, assets: [] })} />);
    expect(html).toContain("Plaza de las Acacias");
    expect(html).toContain("Ver punto en Google Maps");
    expect(html).not.toContain("Calle de muestra 5");
    expect(html).not.toContain("<p></p>");
  });
  it("validates exact draft/public schemas and rejects unknown releases or private paths", () => {
    const draft = fixture();
    expect(RuntimeDraftDocumentSchema.safeParse(draft).success).toBe(true);
    expect(PublishedInvitationDataSchema.safeParse(draft).success).toBe(false);
    expect(RuntimeDraftDocumentSchema.safeParse({ ...draft, release: { ...draft.release, version: 2 } }).success).toBe(false);
    expect(RuntimeDraftDocumentSchema.safeParse({ ...draft, design: { ...draft.design, css: "body{}" } }).success).toBe(false);
    const changed = compileXvRomantico({ ...xvRomanticoFixtureInput(), correctedAnswers: { ...xvRomanticoFixtureInput().correctedAnswers, transportDepartureTime: "16:00" } });
    if (!changed.ok) throw new Error("transport");
    expect(fingerprintInvitationConfigDraft(changed.data)).not.toBe(fingerprintInvitationConfigDraft(draft));
  });
  it("has accessible text/action contrast on all fixed flat surfaces", () => {
    for (const surface of ["#fffafd", "#f7edf3", "#f3dce7", "#e2c8dc", "#d0b9d5", "#f1dce7", "#d7b8cf"]) expect(contrastRatio("#5f4357", surface)).toBeGreaterThanOrEqual(4.5);
    for (const surface of ["#765a72", "#80556e"]) expect(contrastRatio("#fffafd", surface)).toBeGreaterThanOrEqual(4.5);
  });
});
