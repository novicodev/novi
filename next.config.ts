import type { NextConfig } from "next";
import { getPortfolioDemoRewrites } from "./src/lib/portfolio/demo-routing";

const nextConfig: NextConfig = {
  experimental: {
    // Manual-payment receipts permit a real 10 MB file plus multipart framing.
    // Server Actions default to 1 MB, which would reject a valid receipt before
    // the server-side MIME/signature validation runs.
    serverActions: {
      bodySizeLimit: "11mb",
    },
  },
  // Supabase Storage hosts invitation gallery/hero images.
  // Required for next/image optimization of remote Storage URLs.
  // Without this, <Image src="https://<project>.supabase.co/storage/..."> throws.
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
        // Matches: https://<project>.supabase.co/storage/v1/object/public/invitation-assets/...
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },

  async rewrites() {
    return getPortfolioDemoRewrites();
  },

  async headers() {
    return [
      {
        source: "/invitaciones/noche-de-gala/_astro/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },

  // No custom webpack config in MVP. Add only with ADR justification.
};

export default nextConfig;
