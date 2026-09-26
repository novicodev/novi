import { describe, expect, it } from "vitest";
import {
  getPortfolioInvitation,
  portfolioInvitations,
} from "./catalog";

describe("portfolio invitation catalog", () => {
  it("offers a focused, diverse launch catalog", () => {
    expect(portfolioInvitations.length).toBeGreaterThanOrEqual(6);
    expect(portfolioInvitations.length).toBeLessThanOrEqual(10);
    expect(new Set(portfolioInvitations.map((entry) => entry.slug)).size).toBe(
      portfolioInvitations.length,
    );
    expect(new Set(portfolioInvitations.map((entry) => entry.visualWorld)).size).toBeGreaterThanOrEqual(5);
  });

  it("keeps renderer and repository details outside the public catalog", () => {
    const serialized = JSON.stringify(portfolioInvitations);

    expect(serialized).not.toContain("vercelProjectId");
    expect(serialized).not.toContain("repository");
    expect(serialized).not.toContain("renderer");
    expect(portfolioInvitations.every((entry) => entry.demoUrl.startsWith("/invitaciones/"))).toBe(true);
  });

  it("resolves only known commercial designs", () => {
    expect(getPortfolioInvitation("noche-de-gala")?.title).toBe("Noche de gala");
    expect(getPortfolioInvitation("unknown")).toBeUndefined();
  });
});
