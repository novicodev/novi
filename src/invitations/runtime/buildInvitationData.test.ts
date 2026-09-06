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

  it("derives the hero title from the confirmed protagonist when no title was entered", () => {
    const result = buildInvitationData(
      {
        ...defaultConfig,
        event: {
          ...defaultConfig.event,
          name: "Samanta",
          protagonists: "Samanta",
          date: "2026-11-27",
          time: "19:00",
        },
        hero: { ...defaultConfig.hero, title: "" },
        location: { ...defaultConfig.location, name: "Argento Cristal", address: "Cra. 81 #34A-137" },
      },
      { eventSlug: "event" },
      { implementationKey: "catalina-xv", version: 1 },
    );

    expect(result?.content.hero.title).toBe("Samanta");
  });

  it("snapshots configured visual tokens without changing the selected release", () => {
    const result = buildInvitationData(
      {
        ...defaultConfig,
        event: { ...defaultConfig.event, name: "Ana", date: "2026-10-03", time: "19:00" },
        hero: { ...defaultConfig.hero, title: "Ana" },
        location: { ...defaultConfig.location, name: "La Mansión", address: "Santa Elena" },
        theme: { ...defaultConfig.theme, primaryColor: "#123456", secondaryColor: "#fedcba" },
      },
      { eventSlug: "ana" },
      { implementationKey: "isabella-jardin-luz", version: 1 },
    );

    expect(result?.release).toEqual({ implementationKey: "isabella-jardin-luz", version: 1 });
    expect(result?.theme).toMatchObject({ primary: "#123456", accent: "#fedcba" });
  });
});
