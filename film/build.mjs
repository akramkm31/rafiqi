/**
 * node film/build.mjs -> src/features/film/engine.js
 * The pages of the "film" design are plain JavaScript that expects a page of its own. They run here inside one element
 * of the dashboard (a shadow root), so everything they call "document", "location" or "localStorage" is given to them.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build, transform } from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, "../src");
const app = {
  name: "app",
  setup(b) {
    // Only one small helper of this React file is needed.
    b.onResolve({ filter: /^\.\.?\/kit$|^@\/features\/hub\/kit$/ }, (a) => (a.importer.startsWith(path.resolve(src)) ? { path: "kit", namespace: "stub" } : undefined));
    b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export const L = (fr, en, ar) => ({ fr, en, ar }); export const readStored = (k, d) => d;" }));
  },
};
const { outputFiles } = await build({ plugins: [app], entryPoints: [path.join(here, "engine/page.js")], bundle: true, minify: true, format: "iife", target: "es2021", charset: "utf8", write: false, tsconfig: path.join(here, "../tsconfig.json") });

/* The page and its body are two elements here. Tag names keep the weight each rule had. */
const scope = (css) => css
  .replace(/@import[^;]+;/g, "")
  .replace(/html\[data-scale="1(25|50)"\] \{ font-size[^}]*\}/g, "") // the whole app already grows
  .replace(/:root\b/g, "x-html")
  .replace(/(^|[\s,{}(>])html(?=[\s.:[,{)>])/g, "$1x-html")
  .replace(/(^|[\s,{}(>])body(?=[\s.:[,{)>])/g, "$1x-body");
const css = await Promise.all(["page.css", "modes.css", "map.css", "app.css", "space.css"].map((f) => readFile(path.join(here, f), "utf8")));
const small = (await transform(scope(css.join("\n")), { loader: "css", minify: true, charset: "utf8", target: "es2021" })).code;

await writeFile(path.join(src, "features/film/engine.js"), `/* Made by film/build.mjs. Change the files in film/, then run it again. */
export const css = ${JSON.stringify(small)};
export function run(APP, document, location, localStorage, sessionStorage, setInterval) {
${outputFiles[0].text}}
`);
console.log("engine.js", Math.round((outputFiles[0].text.length + small.length) / 1024), "KB");
