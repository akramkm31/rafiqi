/* Downloads the places of the main university cities from OpenStreetMap into src/features/map/snapshot/,
   so the map answers at once even when the public map servers are busy.
   Run:  node scripts/fetch-places.mjs          (only the cities that are missing)
         node scripts/fetch-places.mjs --force  (refresh everything, every few months) */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const CITIES = [
  "alger", "oran", "constantine", "annaba", "tlemcen", "bejaia", "tizi-ouzou", "setif", "batna", "blida",
  "ghardaia", "ouargla", "mostaganem", "biskra", "sidi-bel-abbes", "jijel", "skikda", "chlef", "djelfa", "laghouat",
  "boumerdes", "tiaret", "msila", "medea", "bouira", "tebessa", "bechar", "guelma", "mascara", "saida",
  "el-oued", "khenchela", "oum-el-bouaghi", "bordj-bou-arreridj", "tipaza",
];
/** Half height and half width of the saved area, in degrees (about 22 km across; wider for Algiers). */
const HALF = { default: [0.1, 0.12], alger: [0.12, 0.18] };
const SERVERS = ["https://overpass.openstreetmap.fr/api/interpreter", "https://overpass-api.de/api/interpreter"];
const TAGS = /^(name(:(fr|ar|en))?|amenity|building|cuisine|opening_hours|(contact:)?(phone|website)|addr:(housenumber|street|city))$/;
const OUT = new URL("../src/features/map/snapshot/", import.meta.url);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const centres = Object.fromEntries(
  [...(await readFile(new URL("../src/features/map/cities.ts", import.meta.url), "utf8")).matchAll(/"?([a-z-]+)"?: \[(-?[\d.]+), (-?[\d.]+)\]/g)]
    .map((m) => [m[1], [Number(m[2]), Number(m[3])]]),
);

async function download(query) {
  let last;
  for (let attempt = 0; attempt < 6; attempt++) {
    const url = SERVERS[attempt % SERVERS.length];
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "rafiqi-web/0.1" },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(120_000),
      });
      if (!res.ok) throw new Error(`${url} answered ${res.status}`);
      const json = await res.json();
      if (!Array.isArray(json.elements) || json.remark?.includes("runtime error")) throw new Error(`${url}: ${json.remark ?? "no element list"}`);
      return json.elements;
    } catch (e) {
      last = e;
      await sleep(5_000 * (attempt + 1));
    }
  }
  throw last;
}

await mkdir(OUT, { recursive: true });
const force = process.argv.includes("--force");
const failed = [];

for (const id of CITIES) {
  const file = new URL(`${id}.json`, OUT);
  if (!force && existsSync(file)) continue;
  const [lat, lon] = centres[id];
  const [dLat, dLon] = HALF[id] ?? HALF.default;
  const box = { s: +(lat - dLat).toFixed(2), w: +(lon - dLon).toFixed(2), n: +(lat + dLat).toFixed(2), e: +(lon + dLon).toFixed(2) };
  const bb = `${box.s},${box.w},${box.n},${box.e}`;
  const query = `[out:json][timeout:90];(
nwr["amenity"~"^(restaurant|fast_food|cafe|food_court|university|college|library|pharmacy|hospital|clinic|student_accommodation)$"](${bb});
nwr["building"="dormitory"](${bb});
);out center tags;`;
  try {
    const elements = (await download(query)).map(({ type, id: osmId, lat: la, lon: lo, center, tags = {} }) => ({
      type, id: osmId, lat: la ?? center?.lat, lon: lo ?? center?.lon,
      tags: Object.fromEntries(Object.entries(tags).filter(([k]) => TAGS.test(k))),
    }));
    await writeFile(file, JSON.stringify({ fetchedAt: new Date().toISOString(), box, elements }));
    console.log(`${id}: ${elements.length} places`);
  } catch (e) {
    failed.push(id);
    console.error(`${id}: ${e.message}`);
  }
  await sleep(2_000);
}

/* The index lists exactly the files that exist, so the app never looks for a missing one. */
const index = [];
for (const id of CITIES) {
  const file = new URL(`${id}.json`, OUT);
  if (!existsSync(file)) continue;
  const { box, fetchedAt } = JSON.parse(await readFile(file, "utf8"));
  index.push({ id, box, fetchedAt });
}
await writeFile(new URL("index.json", OUT), `${JSON.stringify(index, null, 1)}\n`);
await writeFile(new URL("LICENSE.md", OUT), "Map data © OpenStreetMap contributors, available under the Open Database License (ODbL): https://www.openstreetmap.org/copyright\n");
console.log(`${index.length}/${CITIES.length} cities saved${failed.length ? `; failed: ${failed.join(", ")}` : ""}`);
process.exitCode = failed.length ? 1 : 0;
