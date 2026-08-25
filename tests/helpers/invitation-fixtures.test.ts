import { describe, it, expect } from "vitest";
import { InvitationConfigSchema, publishableSchema } from "../../src/lib/validation/invitation";
import { buildPublishableConfig, buildDraftConfig } from "./invitation-fixtures";

describe("invitation fixtures", () => {
  it("builds a config that passes both schema levels", () => {
    const config = buildPublishableConfig("Fixture Event");
    expect(InvitationConfigSchema.safeParse(config).success).toBe(true);
    expect(publishableSchema.safeParse(config).success).toBe(true);
    expect(config.event.name).toBe("Fixture Event");
  });

  it("builds a draft config that is NOT publishable (no date / no hero title)", () => {
    const config = buildDraftConfig();
    expect(InvitationConfigSchema.safeParse(config).success).toBe(true);
    expect(publishableSchema.safeParse(config).success).toBe(false);
    expect(config.hero.title).toBe("");
    expect(config.event.date).toBeNull();
  });

  it("merges caller overrides into the built config", () => {
    const config = buildPublishableConfig("Base", { hero: { title: "Override" } });
    expect(config.hero.title).toBe("Override");
    expect(config.event.name).toBe("Base");
  });

  it("returns independent objects per call (no shared references)", () => {
    const a = buildPublishableConfig("A");
    const b = buildPublishableConfig("B");
    a.event.name = "MUTATED";
    expect(b.event.name).toBe("B");
  });
});