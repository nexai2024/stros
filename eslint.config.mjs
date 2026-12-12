import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next:
  globalIgnores([
    ".next/**",
    ".open-next/**",
    ".wrangler/**",
    ".agents/**",
    ".claude/**",
    ".cursor/**",
    ".devin/**",
    "freebuff-sites-build/**",
    "freebuff.open-next.config.ts",
    "migrations/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/prisma/contract.d.ts",
  ]),
]);

export default eslintConfig;
