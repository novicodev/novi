import { defineConfig } from "vitest/config";
import base from "../../../vitest.config";

export default defineConfig({
  ...base,
  test: { ...base.test, include: ["docs/audits/issue-320/reproduction.test.ts"] },
});
