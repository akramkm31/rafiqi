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
    // Third-party OCR files copied by scripts/copy-ocr.mjs.
    "public/ocr/**",
    // The home page: plain browser code with one compiled 3D file, not part of the React app.
    "public/day/**",
    // The film pages: compact browser code approved in the preview, and what film/build.mjs makes of it.
    "film/engine/**",
    "src/features/film/engine.js",
  ]),
]);

export default eslintConfig;
