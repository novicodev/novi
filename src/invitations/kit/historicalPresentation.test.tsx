import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import Rosa from "../templates/rosa-ceremonial/v1/Invitation";
import Romantico from "../templates/xv-romantico/v1/Invitation";
import { compileRosa } from "../templates/rosa-ceremonial/v1/compile";
import { compileXvRomantico } from "../templates/xv-romantico/v1/compile";
import { rosaFixtureInput } from "../templates/rosa-ceremonial/v1/fixtures";
import { xvRomanticoFixtureInput } from "../templates/xv-romantico/v1/fixtures";
import { projectRosa } from "../templates/rosa-ceremonial/v1/project";
import { projectXvRomantico } from "../templates/xv-romantico/v1/project";
import { AuthoredRuntimeDraftSchema } from "../runtime/authoredConfig";
import { fingerprintInvitationConfigDraft } from "../runtime/lifecycle";

/** Preserve historical markup, allowing only known serialization and ICU time-label differences. */
function normalize(html: string) {
  return html
    .replace(/<a href="([^"]*)" class="([^"]*)"/g, '<a class="$2" href="$1"')
    .replace(/class="([^"]*)"/g, (_, value: string) => `class="${value.trim()}"`)
    .replace(/(<time\b[^>]*>)([^<]*)(<\/time>)/g, (_, open: string, label: string, close: string) => {
      // ICU 77: "16 de octubre, 5:00 p.\u00a0m."; newer ICU: "16 de octubre a las 5:00 p. m.".
      const equivalentLabel = label
        .replace(/([ap]\.)[\u00a0\u202f](m\.)/g, "$1 $2")
        .replace(/^(\d{1,2} de \p{L}+) a las (?=\d{1,2}:\d{2}\b)/u, "$1, ");
      return `${open}${equivalentLabel}${close}`;
    });
}
describe("historical HTML comparison across ICU versions", () => {
  it("accepts only equivalent Spanish time separators emitted by Intl", () => {
    const oldIcu = '<time dateTime="2027-10-16T17:00:00-05:00">16 de octubre, 5:00 p.\u00a0m.</time>';
    const newIcu = '<time dateTime="2027-10-16T17:00:00-05:00">16 de octubre a las 5:00 p. m.</time>';
    expect(normalize(oldIcu)).toBe(normalize(newIcu));
    expect(normalize('<time>5:00 a.\u202fm.</time>')).toBe(normalize('<time>5:00 a. m.</time>'));
  });
  it("still detects changed dates, hours, text and datetime attributes", () => {
    const reference = '<time dateTime="2027-10-16T17:00:00-05:00">16 de octubre, 5:00 p. m.</time>';
    for (const changed of [
      reference.replace("5:00", "6:00"),
      reference.replace("16 de octubre", "17 de octubre"),
      reference.replace("p. m.", "a. m."),
      reference.replace("T17:00", "T18:00"),
    ]) expect(normalize(changed)).not.toBe(normalize(reference));
  });
  it("preserves whitespace and copy outside time labels", () => {
    const copy = '<p>16 de octubre a las 5:00 p.\u00a0m.</p>';
    expect(normalize(copy)).toBe(copy);
  });
});

for (const template of ["rosa", "romantico"] as const) {
  describe(`${template} historical rendering`, () => {
    for (const reduced of [false, true]) for (const photo of [false, true]) {
      it(`retains default markup, document and fingerprint reduced=${reduced} photo=${photo}`, async () => {
        const compiled = template === "rosa" ? compileRosa(rosaFixtureInput(reduced)) : compileXvRomantico(xvRomanticoFixtureInput(reduced));
        if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
        const before = JSON.stringify(compiled.data);
        const fingerprint = fingerprintInvitationConfigDraft(compiled.data);
        const assets = photo ? [{ role: "hero" as const, src: "/portrait.webp", path: "runtime/synthetic/portrait.webp", alt: "Retrato sintético" }] : [];
        const data = template === "rosa"
          ? projectRosa({ config: compiled.data as Parameters<typeof projectRosa>[0]["config"], assets })
          : projectXvRomantico({ config: compiled.data as Parameters<typeof projectXvRomantico>[0]["config"], assets });
        const html = template === "rosa" ? renderToStaticMarkup(<Rosa data={data as Parameters<typeof Rosa>[0]["data"]} />) : renderToStaticMarkup(<Romantico data={data as Parameters<typeof Romantico>[0]["data"]} />);
        const reference = readFileSync(new URL(`../../../tests/fixtures/kit/${template}-${reduced ? "reduced" : "abundant"}-${photo ? "photo" : "no-photo"}.html`, import.meta.url), "utf8");
        expect(normalize(html)).toBe(normalize(reference));
        expect(JSON.stringify(compiled.data)).toBe(before);
        expect(JSON.stringify(AuthoredRuntimeDraftSchema.parse(compiled.data))).toBe(before);
        expect(fingerprintInvitationConfigDraft(compiled.data)).toBe(fingerprint);
        await expect(createHash("sha256").update(before).digest("hex")).toMatchFileSnapshot(`../../../tests/fixtures/kit/${template}-${reduced ? "reduced" : "abundant"}.sha256`);
      });
    }
  });
}
