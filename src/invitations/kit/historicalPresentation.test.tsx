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

/** Captured before extraction. Ignore only inconsequential whitespace in class attributes. */
function normalize(html: string) {
  return html.replace(/<a href="([^"]*)" class="([^"]*)"/g, '<a class="$2" href="$1"').replace(/class="([^"]*)"/g, (_, value: string) => `class="${value.trim()}"`);
}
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
