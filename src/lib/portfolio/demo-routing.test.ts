import { describe, expect, it } from "vitest";
import { portfolioFamilySlugs, portfolioFamilies } from "./catalog";
import { getPortfolioDemoAssetHeaders, getPortfolioDemoRewrites } from "./demo-routing";

const externalFamilies = portfolioFamilies.filter(({ demoKind }) => demoKind !== "native");
const origins = Object.fromEntries(portfolioFamilySlugs.map((slug) => [
  `NOVI_DEMO_${slug.replaceAll("-", "_").toUpperCase()}_ORIGIN`,
  `https://${slug}.example.com`,
]));

describe("portfolio demo routing", () => {
  it("mounts each approved external family below demo without rewriting the family root", () => {
    const rewrites = getPortfolioDemoRewrites({ NODE_ENV: "production", ...origins });
    expect(rewrites).toHaveLength(externalFamilies.length * 2);
    for (const family of externalFamilies) {
      const destination = `https://${family.slug}.example.com${family.demoRoute}`;
      expect(rewrites).toContainEqual({ source: family.demoRoute, destination });
      expect(rewrites).toContainEqual({
        source: `${family.demoRoute}/:path+`,
        destination: `${destination}/:path+`,
      });
      expect(rewrites.some(({ source }) => source === family.familyRoute)).toBe(false);
      expect(rewrites.find(({ source }) => source === family.demoRoute)?.source.endsWith("/"))
        .toBe(false);
    }
    expect(rewrites.some(({ source }) => source.includes("noche-de-gala"))).toBe(false);
  });

  it("keeps native demos on the local route even when an origin is configured", () => {
    const rewrites = getPortfolioDemoRewrites({
      NODE_ENV: "production",
      NOVI_DEMO_LUZ_DE_GRACIA_ORIGIN: "https://luz.example.com",
    });
    expect(rewrites.some(({ source }) => source.includes("luz-de-gracia"))).toBe(false);
  });

  it("limits immutable caching to Astro assets under approved demo paths", () => {
    expect(getPortfolioDemoAssetHeaders()).toEqual(externalFamilies.map((family) => ({
      source: `${family.demoRoute}/_astro/:path+`,
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    })));
  });

  it("fails closed for missing and unsafe origins", () => {
    const unsafe = [
      "http://demo.example.com", "http://localhost:4321", "https://localhost:4321",
      "https://127.0.0.2", "https://[::1]", "https://app.localhost",
      "https://user:pass@demo.example.com", "https://demo.example.com/path",
      "https://demo.example.com?x=1", "https://demo.example.com/#fragment",
      "javascript:alert(1)",
    ];
    expect(getPortfolioDemoRewrites({ NODE_ENV: "production" })).toEqual([]);
    for (const origin of unsafe) {
      expect(getPortfolioDemoRewrites({
        NODE_ENV: "production", NOVI_DEMO_JARDIN_ENCANTADO_ORIGIN: origin,
      })).toEqual([]);
    }
  });

  it("permits HTTP loopback only in development", () => {
    const environment = { NOVI_DEMO_JARDIN_ENCANTADO_ORIGIN: "http://127.0.0.1:4321/" };
    expect(getPortfolioDemoRewrites({ NODE_ENV: "development", ...environment })[0]?.destination)
      .toBe("http://127.0.0.1:4321/invitaciones/jardin-encantado/demo");
    expect(getPortfolioDemoRewrites({ NODE_ENV: "test", ...environment })).toEqual([]);
  });

  it("normalizes a trailing slash on the configured origin", () => {
    expect(getPortfolioDemoRewrites({
      NODE_ENV: "production",
      NOVI_DEMO_JARDIN_ENCANTADO_ORIGIN: "https://jardin.example.com/",
    })).toContainEqual({
      source: "/invitaciones/jardin-encantado/demo",
      destination: "https://jardin.example.com/invitaciones/jardin-encantado/demo",
    });
  });
});
