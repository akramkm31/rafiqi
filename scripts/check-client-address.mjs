// Checks, from this computer, that the live app counts visitors on their real address, that it cannot be forged, and
// whether the server can be reached without the CDN.
//   npm run check:address -- https://rafiqi.gosto.online [ORIGIN_IP]
// ORIGIN_IP: hPanel > plan details. Run it after any change of host, CDN or proxy.
// Exit code: 0 all good, 1 a wrong or forged address, 3 addresses good but the origin answers without the CDN.
import { lookup } from "node:dns/promises";
import { isIPv6 } from "node:net";
import tls from "node:tls";

const [site, origin] = process.argv.slice(2);
if (!site?.startsWith("https://")) {
  console.error("Usage: npm run check:address -- https://SITE [ORIGIN_IP]");
  process.exit(2);
}
const host = new URL(site).hostname;

const seenBy = (server, lines = []) =>
  new Promise((resolve) => {
    let data = "";
    const socket = tls.connect({ host: server, port: 443, servername: host, ALPNProtocols: ["http/1.1"] }, () =>
      socket.write(`GET /api/client-address HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n${lines.map((l) => `${l}\r\n`).join("")}\r\n`));
    socket.on("data", (d) => (data += d));
    socket.on("end", () => resolve(/"address":"([^"]+)"/.exec(data)?.[1] ?? `HTTP ${data.split(" ")[1]}`));
    socket.on("error", (e) => resolve(e.code));
    socket.setTimeout(15_000, () => { socket.destroy(); resolve("timeout"); });
  });

const fake = "198.51.100.77"; // documentation range: never a real visitor
const forged = {
  "no header": [],
  "X-Forwarded-For": [`X-Forwarded-For: ${fake}`],
  "X-Forwarded-For list": [`X-Forwarded-For: ${fake}, ${fake}`],
  "X-Forwarded-For twice": [`X-Forwarded-For: ${fake}`, `X-Forwarded-For: ${fake}`],
  "X-Forwarded-For IPv6": ["X-Forwarded-For: 2001:db8::77"],
  "underscores": [`X_Forwarded_For: ${fake}`],
  "trailing comma": [`X-Forwarded-For: ${fake},`],
  "Connection trick": ["Connection: X-Forwarded-For", `X-Forwarded-For: ${fake}`],
  "CDN look-alike": ["Via: 1.1 hcdn", "CDN-Loop: hcdn", `X-Forwarded-For: ${fake}`, `X-Real-IP: ${fake}`],
  "other headers": ["X-Real-IP", "CF-Connecting-IP", "True-Client-IP", "X-Client-IP"].map((h) => `${h}: ${fake}`).concat(`Forwarded: for=${fake}`),
};

/** The public address of this computer as the app writes it: IPv6 by its /64. */
async function publicAddress(family) {
  const text = (await (await fetch(`https://api${family}.ipify.org`, { signal: AbortSignal.timeout(10_000) })).text()).trim();
  if (!isIPv6(text)) return text;
  const [head, tail] = new URL(`http://[${text}]`).hostname.slice(1, -1).split("::");
  const left = head ? head.split(":") : [], right = tail ? tail.split(":") : [];
  return `${[...left, ...Array(8 - left.length - right.length).fill("0"), ...right].slice(0, 4).join(":")}::/64`;
}

const real4 = await publicAddress(4);
const real6 = await publicAddress(6).catch(() => undefined);
const resolve = (family) => lookup(host, { all: true, family }).catch(() => []);
const servers = (await resolve(4)).map((a) => ["CDN", a.address, real4]);
if (real6) servers.push(...(await resolve(6)).map((a) => ["CDN IPv6", a.address, real6]));
if (!servers.length) { console.error(`${host}: no address found`); process.exit(1); }

let failed = 0, originOpen = false;
async function check([kind, server, real], n) {
  for (const [name, lines] of Object.entries(forged)) {
    const seen = await seenBy(server, lines);
    if (seen !== real) failed++;
    console.log(`${seen === real ? "ok  " : "FAIL"} ${kind} ${n + 1}: ${name}${seen === real ? "" : ` -> ${seen}`}`);
  }
}
async function checkOrigin() {
  const answer = await seenBy(origin);
  // Anything the app itself wrote, or its own 429, means the request reached it.
  originOpen = !/^(E[A-Z]+|timeout|HTTP (403|421|undefined))$/.test(answer);
  if (!originOpen) return console.log(`ok   origin: closed without the CDN (${answer})`);
  await check(["origin", origin, real4], 0);
}
await Promise.all([...servers.map(check), ...(origin ? [checkOrigin()] : [])]);

if (!real6) console.log("skip IPv6: this computer has none. Run it once from a network that has it.");
if (!origin) console.log("skip origin: no ORIGIN_IP given.");
if (originOpen) console.log("WARN origin: it answers without the CDN, so the CDN's own blocking can be walked around (docs/SECURITY.md).");
console.log(failed ? `${failed} FAILED: the app does not see this computer's address (${real4}${real6 ? `, ${real6}` : ""}).` : "Addresses: good, none could be forged.");
console.log(`This is one network. Run it from another, or open ${site}/api/client-address on a phone using mobile data: it must show a different address.`);
process.exitCode = failed ? 1 : originOpen ? 3 : 0;
