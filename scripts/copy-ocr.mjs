/* Copies the OCR engine and its French/Arabic data into public/ocr, so card photos are read on the
   device with files served by Rafiqi itself (no third-party CDN). Runs before dev and build. */
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";

const to = "public/ocr";
mkdirSync(to, { recursive: true });
copyFileSync("node_modules/tesseract.js/dist/worker.min.js", `${to}/worker.min.js`);
for (const f of readdirSync("node_modules/tesseract.js-core")) {
  if (f.endsWith("-lstm.wasm.js")) copyFileSync(`node_modules/tesseract.js-core/${f}`, `${to}/${f}`);
}
for (const lang of ["ara", "fra"]) {
  copyFileSync(`node_modules/@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`, `${to}/${lang}.traineddata.gz`);
}
