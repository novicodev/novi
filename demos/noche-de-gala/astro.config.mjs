import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://invitanovi.com",
  base: "/invitaciones/noche-de-gala",
  output: "static",
  trailingSlash: "always",
  vite: {
    cacheDir: "./.vite-cache",
  },
});
