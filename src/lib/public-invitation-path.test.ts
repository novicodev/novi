import { describe, expect, it } from "vitest";
import { buildProjectPublicInvitationPath } from "./public-invitation-path";

describe("buildProjectPublicInvitationPath", () => {
  it("uses the project slug for a runtime publication", () => {
    expect(buildProjectPublicInvitationPath("isabella-xv", true)).toBe(
      "/i/isabella-xv",
    );
  });

  it("preserves the legacy public route", () => {
    expect(buildProjectPublicInvitationPath("isabella-xv", false)).toBe(
      "/isabella-xv",
    );
  });
});
