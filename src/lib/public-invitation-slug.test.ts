import { describe, expect, it } from "vitest";
import { resolvePublicInvitationSlug } from "./public-invitation-slug";

describe("resolvePublicInvitationSlug", () => {
  it("uses the project slug for project-owned events", () => {
    expect(resolvePublicInvitationSlug("event-internal", "project-public")).toBe("project-public");
  });

  it("uses the event slug for legacy or independent events", () => {
    expect(resolvePublicInvitationSlug("legacy-public", null)).toBe("legacy-public");
    expect(resolvePublicInvitationSlug("independent-public")).toBe("independent-public");
  });
});
