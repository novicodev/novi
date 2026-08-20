import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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

  // No custom webpack config in MVP. Add only with ADR justification.
};

export default nextConfig;
