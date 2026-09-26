import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://novi.com.co",
  base: "/invitaciones/noche-de-gala",
  output: "static",
  trailingSlash: "always",
  vite: {
    cacheDir: "./.vite-cache",
  },
});
