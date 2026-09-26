import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Independent Astro demos keep their generated artifacts inside their
    // own project roots; Novi's ESLint gate must not lint generated code.
    "demos/**/.astro/**",
    "demos/**/.vite-cache/**",
    "demos/**/dist/**",
  ]),
]);

export default eslintConfig;
