type Environment = Record<string, string | undefined>;

export type PortfolioDemoRewrite = {
  source: string;
  destination: string;
};

function safeOrigin(value: string | undefined, nodeEnv: string | undefined) {
  if (!value) return undefined;

  try {
    const url = new URL(value);
    const isLocalDevelopment = nodeEnv !== "production"
      && url.protocol === "http:"
      && ["localhost", "127.0.0.1"].includes(url.hostname);

    if (url.protocol !== "https:" && !isLocalDevelopment) return undefined;
    if (url.username || url.password || url.search || url.hash) return undefined;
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
  const origin = safeOrigin(
    environment.NOVI_NIGHT_GALA_DEMO_ORIGIN,
    environment.NODE_ENV,
  );
  if (!origin) return [];

  return [
    {
      source: "/invitaciones/noche-de-gala",
      destination: `${origin}/invitaciones/noche-de-gala/`,
    },
    {
      source: "/invitaciones/noche-de-gala/:path+",
      destination: `${origin}/invitaciones/noche-de-gala/:path+`,
    },
  ];
}
