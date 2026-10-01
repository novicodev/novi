import { describe, expect, it } from "vitest";
import { mergeRequestIntakeSection, REQUEST_INTAKE_INPUTS } from "./request-intake";
import { productionDefinition } from "./production";
import { CommercialAddonSelectionSchema } from "@/lib/commercial/addons";

describe("pre-contract intake", () => {
  it("collects base facts without deriving capabilities from requested products", () => {
    expect(CommercialAddonSelectionSchema.parse(["music", "photo-gallery"])).toHaveLength(2);
    const ids = productionDefinition("xv", REQUEST_INTAKE_INPUTS).sections.flatMap((section) => section.fields.map((field) => field.id));
    expect(ids).toContain("xvWelcome");
    expect(ids).not.toContain("xvMusicInfo");
    expect(ids).not.toContain("xvRsvpDeadline");
    expect(ids).not.toContain("xvRsvpPhone");
  });
  it("rejects addon configuration and arbitrary injected facts at the public boundary", () => {
    expect(() => mergeRequestIntakeSection("xv", { type: "xv" }, "xv-content", { xvMusicInfo: "Forge" })).toThrow();
    expect(() => mergeRequestIntakeSection("xv", { type: "xv" }, "xv-content", { grants: ["music"] })).toThrow();
  });
  it("preserves saved inactive content when editing a different section", () => {
    const saved = { type: "xv", xvWelcome: "Mi mensaje", xvDisplayName: "Alma" };
    const edited = mergeRequestIntakeSection("xv", saved, "xv-essentials", { xvDisplayName: "Alma María", xvDate: "2027-08-15" });
    expect(edited.xvWelcome).toBe("Mi mensaje");
    expect(edited.xvDisplayName).toBe("Alma María");
  });
});
