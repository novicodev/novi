// Diagnostic assertions of current behavior, not acceptance tests for fixes.
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { compileLuz } from "@/invitations/templates/luz-de-gracia/v1/compile";
import { luzDeGraciaFixtureInput } from "@/invitations/templates/luz-de-gracia/v1/fixtures";
import { renderRuntimeConfig } from "@/invitations/runtime/renderRuntimeConfig";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { LuzPublishedSchema } from "@/invitations/templates/luz-de-gracia/v1/schema";
vi.mock("server-only", () => ({}));

describe("issue 324 diagnostic reproductions", () => {
  it("retains hosts in the compiled document but drops them from HTML without a message", async () => {
    const source = luzDeGraciaFixtureInput(true);
    source.facts.hosts = "Familia Sintética Auditoría";
    const result = compileLuz(source);
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    expect(result.data.content.hero.hosts).toBe(source.facts.hosts);
    const html = renderToStaticMarkup(await InvitationRuntime({ data: renderRuntimeConfig({ config: result.data, assets: [] }) }));
    expect(html).not.toContain(source.facts.hosts);
    expect(html).not.toContain('data-beat="welcome"');
  });

  it("accepts a public start and venue inconsistent with the displayed itinerary", () => {
    const result = compileLuz(luzDeGraciaFixtureInput());
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    const candidate = structuredClone(result.data);
    candidate.publicFacts.event.startsAt = "2028-01-01T01:00:00-05:00";
    candidate.publicFacts.event.venue.name = "Otro lugar sintético";
    expect(LuzPublishedSchema.safeParse(candidate).success).toBe(true);
    // A validation gap, not evidence that the trusted compiler produces it.
  });
});
