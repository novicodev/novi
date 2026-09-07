import { describe, expect, it } from "vitest";
import { classifyProjectAsset } from "./project-assets";

describe("classifyProjectAsset", () => {
  it("keeps references non-authorized", () => {
    expect(classifyProjectAsset({ purpose: "reference", usageConsent: null })).toEqual({
      valid: true,
      purpose: "reference",
      usageConsentAt: null,
    });
  });

  it("rejects invitation files without explicit consent", () => {
    expect(classifyProjectAsset({ purpose: "invitation", usageConsent: null })).toEqual({ valid: false });
  });

  it("records consent for invitation files", () => {
    const result = classifyProjectAsset({ purpose: "invitation", usageConsent: "true" });
    expect(result.valid).toBe(true);
    if (result.valid) expect(result.usageConsentAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
