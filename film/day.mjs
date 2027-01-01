/**
 * node film/day.mjs : the films of the home page (public/day) start at once. Run it after the page was brought over from
 * Lovable (live.cjs writes public/day again). It changes three places: the styles go inside the page, the head asks for the first film with the first
 * files, and the page shows a film only once it is whole. Running it twice changes nothing more.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";

// A scene not on screen yet waits for the films already asked for.
const dir = new URL("../public/day/", import.meta.url), page = new URL("index.html", dir);
const old = readdirSync(new URL("js/", dir)).find((f) => /^app-/.test(f));
let js = readFileSync(new URL("js/" + old, dir), "utf8"), html = readFileSync(page, "utf8");
if (js.includes("dayFilm")) { console.log("already done"); process.exit(0); }
const once = (s, find, by) => { const all = [...s.matchAll(new RegExp(find, "g"))]; if (all.length !== 1) throw Error(`expected once: ${find} (${all.length})`); return s.replace(new RegExp(find), by); };

const N = "([\\w$]+)";
js = once(js, `\\.mp4\`;${N}\\.getAttribute\\("src"\\)!==${N}&&\\(\\1\\.classList\\.remove\\("on"\\),\\1\\.src=\\2\\),${N}&&\\1\\.paused`,
  (_, v, url, on) => `.mp4?v=2\`;${v}.dataset.go=${on}?"1":"",${v}.dataset.film!==${url}&&(${v}.classList.remove("on"),${v}.dataset.film=${url},dayFilm(${v},${url})),${on}&&${v}.src&&${v}.paused`);
js = `const dayFilms={},dayGet=u=>dayFilms[u]??=fetch(u).then(r=>{if(!r.ok)throw Error(r.status);return r.blob()}).then(b=>URL.createObjectURL(b)),dayFilm=async(v,u)=>{v.dataset.go||await Promise.allSettled(Object.values(dayFilms));const show=s=>{v.isConnected&&v.dataset.film===u&&(v.src=s,v.dataset.go&&v.play().catch(()=>{}))};v.disablePictureInPicture=!0;dayGet(u).then(show,()=>{delete dayFilms[u];show(u)})};${js}`;
const now = `app-${createHash("sha256").update(js).digest("hex").slice(0, 8).toUpperCase()}.js`;
writeFileSync(new URL("js/" + old, dir), js); renameSync(new URL("js/" + old, dir), new URL("js/" + now, dir));
html = html.replaceAll(old, now);
// with the first files, on the first (HTTP/2) connection: later ones crawl on some networks
const film = (name, media) => `<link rel="preload" as="fetch" crossorigin href="/day/film/${name}.mp4?v=2" media="(prefers-reduced-motion:no-preference) and ${media}">`;
html = once(html, `<link rel="modulepreload" href="/day/js/scene-`, (m) => `${film("open-t", "(max-aspect-ratio:11/10)")}\n${film("open", "(min-aspect-ratio:11/10)")}\n${m}`);
// the styles inside the page: on a slow connection the words waited for that file
const css = readFileSync(new URL("style.css", dir), "utf8");
if (css.includes("</style") || /url\((?!["']?(\/|data:))/.test(css)) throw Error("these styles cannot go inside the page");
html = once(html, `<link rel="stylesheet" href="/day/style\\.css[^>]*>`, () => `<style>${css}</style>`);
writeFileSync(page, html);
console.log("ok", now);
