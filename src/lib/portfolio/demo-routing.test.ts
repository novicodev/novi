import { describe, expect, it } from "vitest";
import { getPortfolioDemoRewrites } from "./demo-routing";

describe("portfolio demo routing", () => {
  it("proxies the complete mounted path to the independent deployment", () => {
    expect(getPortfolioDemoRewrites({
      NODE_ENV: "production",
      NOVI_NIGHT_GALA_DEMO_ORIGIN: "https://noche-de-gala.example.com/",
    })).toEqual([
      {
        source: "/invitaciones/noche-de-gala",
        destination: "https://noche-de-gala.example.com/invitaciones/noche-de-gala/",
      },
      {
        source: "/invitaciones/noche-de-gala/:path+",
        destination: "https://noche-de-gala.example.com/invitaciones/noche-de-gala/:path+",
      },
    ]);
  });

  it("fails closed for missing or unsafe production origins", () => {
    expect(getPortfolioDemoRewrites({ NODE_ENV: "production" })).toEqual([]);
    expect(getPortfolioDemoRewrites({
      NODE_ENV: "production",
      NOVI_NIGHT_GALA_DEMO_ORIGIN: "http://demo.example.com",
    })).toEqual([]);
  });

  it("allows localhost only for local end-to-end verification", () => {
    expect(getPortfolioDemoRewrites({
      NODE_ENV: "development",
      NOVI_NIGHT_GALA_DEMO_ORIGIN: "http://127.0.0.1:4321",
    })[0]?.destination).toContain("http://127.0.0.1:4321/");
  });
});
