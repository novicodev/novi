import { describe, expect, it } from "vitest";
import { defaultConfig } from "@/templates/basic-event-v1/config";
import { buildInvitationData } from "./buildInvitationData";

describe("buildInvitationData", () => {
  it("uses the project slug and produces a schema-ready runtime document", () => {
    const config = {
      ...defaultConfig,
      event: {
        ...defaultConfig.event,
        name: "XV de Ana",
        slug: "event-internal",
        type: "xv",
        date: "2026-10-03",
        time: "19:00",
      },
      hero: { ...defaultConfig.hero, title: "XV", image: "/hero.jpg" },
      location: { ...defaultConfig.location, name: "La Mansión", address: "Santa Elena" },
    };

    const result = buildInvitationData(
      config,
      { eventSlug: "event-internal", projectSlug: "project-public" },
      { implementationKey: "catalina-xv", version: 1 },
    );

    expect(result?.event.slug).toBe("project-public");
    expect(result?.event.startsAt).toBe("2026-10-03T19:00:00-05:00");
    expect(result?.assets).toHaveLength(1);
  });

  it("does not build when confirmed runtime facts are incomplete", () => {
    expect(buildInvitationData(defaultConfig, { eventSlug: "event" }, { implementationKey: "catalina-xv", version: 1 })).toBeNull();
  });
});
