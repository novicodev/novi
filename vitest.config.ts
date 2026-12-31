import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "tests/**/*.test.ts"],
    // Hermeticity (R2): integration suites need the local Supabase stack and
    // run ONLY via `pnpm test:integration`; `pnpm test` must stay green
    // without docker.
    exclude: ["tests/integration/**"],
    environment: "node",
    globals: false,
  },
  resolve: {
    alias: {
      "next/font/google": path.resolve(__dirname, "./tests/helpers/next-font-google.ts"),
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
