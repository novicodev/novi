import { describe, expect, it } from "vitest";
import { buildProjectPublicInvitationPath } from "./public-invitation-path";

describe("buildProjectPublicInvitationPath", () => {
  it("uses the canonical project slug regardless of publication pipeline", () => {
    expect(buildProjectPublicInvitationPath("isabella-xv")).toBe(
      "/isabella-xv",
    );
  });
});
