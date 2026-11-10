import { describe, expect, it } from "vitest";
import { configurationParams, readConfiguration } from "./configuration";

describe("public commercial navigation", () => {
  it("keeps an existing variant and the approved addons through the summary", () => {
    const params = configurationParams("atardecer", ["music","animated-envelope"],"xv");
    const selection = readConfiguration("jardin-encantado",Object.fromEntries(params));
    expect(selection).toMatchObject({ variant: { slug: "atardecer" }, addons: ["music","animated-envelope"], eventType: "xv",validAddons: false });
  });
  it("rejects unknown designs and disallowed or duplicated addons", () => {
    expect(readConfiguration("unknown",{})).toBeNull();
    expect(readConfiguration("luz-de-gracia",{})).toBeNull();
    for (const addons of ["giftRegistry","music,music"]) expect(readConfiguration("cielo-floral",{addons})).toMatchObject({ validAddons: false, addons: [] });
  });
  it("normalizes hostile variant/event values to the catalog rather than propagating them", () => {
    const selection = readConfiguration("cielo-floral",{ variant: "../private",eventType: "unapproved",configured: "1" });
    expect(selection).toMatchObject({ variant: { slug: "cielo-luminoso" },eventType: "xv",addons: [] });
  });
});

describe("catalog event intent handoff", () => {
  it.each(["xv", "boda"])("keeps the chosen %s event across variant and addon configuration", (eventType) => {
    const params = configurationParams("atardecer", ["music"], eventType);
    expect(readConfiguration("jardin-encantado", Object.fromEntries(params))).toMatchObject({
      eventType, variant: { slug: "atardecer" }, addons: ["music"],
    });
  });

  it("does not infer commercial eligibility from a visual category or hostile query", () => {
    expect(readConfiguration("luz-de-gracia", { eventType: "first-communion" })).toBeNull();
    expect(readConfiguration("jardin-encantado", { eventType: "first-communion" })?.eventType).toBeUndefined();
    expect(readConfiguration("jardin-encantado", { eventType: ["boda", "xv"] })?.eventType).toBeUndefined();
    expect(readConfiguration("jardin-encantado", {})?.eventType).toBeUndefined();
  });
});
