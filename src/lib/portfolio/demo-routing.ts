import { portfolioFamilies } from "./catalog";

type Environment = Record<string, string | undefined>;

export type PortfolioDemoRewrite = {
  source: string;
  destination: string;
};

function safeOrigin(value: string | undefined, nodeEnv: string | undefined) {
  if (!value) return undefined;

  try {
    const url = new URL(value);
    const isLocalDevelopmentHost = ["localhost", "127.0.0.1"].includes(url.hostname);
    const isLoopback = isLocalDevelopmentHost
      || url.hostname.endsWith(".localhost")
      || url.hostname.startsWith("127.")
      || url.hostname === "[::1]";
    const isLocalDevelopment = nodeEnv === "development" && isLocalDevelopmentHost;

    if (isLoopback && !isLocalDevelopment) return undefined;
    if (url.protocol !== "https:" && !(isLocalDevelopment && url.protocol === "http:")) return undefined;
    if (url.username || url.password || url.search || url.hash) return undefined;
    if (url.pathname !== "/" || ![url.origin, `${url.origin}/`].includes(value)) return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

/**
 * Operational routing is intentionally separate from the commercial catalog.
 * Removing a rewrite lets a future native route take over without changing a
 * portfolio entry or its public URL.
 */
export function getPortfolioDemoRewrites(
  environment: Environment = process.env,
): PortfolioDemoRewrite[] {
  return portfolioFamilies.filter((family) => family.demoKind !== "native").flatMap(({ slug }) => {
    const key = `NOVI_DEMO_${slug.replaceAll("-", "_").toUpperCase()}_ORIGIN`;
    const origin = safeOrigin(environment[key], environment.NODE_ENV);
    if (!origin) return [];

    const demoRoute = `/invitaciones/${slug}/demo`;
    return [
      { source: demoRoute, destination: `${origin}${demoRoute}` },
      { source: `${demoRoute}/:path+`, destination: `${origin}${demoRoute}/:path+` },
    ];
  });
}

export function getPortfolioDemoAssetHeaders() {
  return portfolioFamilies
    .filter((family) => family.demoKind !== "native")
    .map(({ slug }) => ({
      source: `/invitaciones/${slug}/demo/_astro/:path+`,
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }));
}
