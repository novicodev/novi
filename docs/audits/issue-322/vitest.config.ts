// #335: retained command entrypoint now runs the safe regression.
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(process.cwd(), "src") } },
  test: { environment: "node", include: ["src/lib/actions/project-onboarding.asset-deletion.test.ts"] },
});
