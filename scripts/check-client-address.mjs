// Checks, from this computer, that the live app counts visitors on their real address and that it cannot be forged.
//   npm run check:address -- https://rafiqi.gosto.online [ORIGIN_IP]
// ORIGIN_IP (hPanel > plan details) also tests the server without the CDN. Run it after any change of host, CDN or proxy.
import { lookup } from "node:dns/promises";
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
    socket.setTimeout(20_000, () => { socket.destroy(); resolve("timeout"); });
  });

const fake = "198.51.100.77"; // documentation range: never a real visitor
const forged = {
  "no header": [],
  "X-Forwarded-For": [`X-Forwarded-For: ${fake}`],
  "X-Forwarded-For list": [`X-Forwarded-For: ${fake}, ${fake}`],
  "X-Forwarded-For twice": [`X-Forwarded-For: ${fake}`, `X-Forwarded-For: ${fake}`],
  "trailing comma": [`X-Forwarded-For: ${fake},`],
  "Connection trick": ["Connection: X-Forwarded-For", `X-Forwarded-For: ${fake}`],
  "other headers": ["X-Real-IP", "CF-Connecting-IP", "True-Client-IP", "X-Client-IP"].map((h) => `${h}: ${fake}`).concat(`Forwarded: for=${fake}`),
};

const real = (await (await fetch("https://api4.ipify.org", { signal: AbortSignal.timeout(15_000) })).text()).trim();
const servers = (await lookup(host, { all: true, family: 4 })).map((a) => ["CDN", a.address]);
if (origin) servers.push(["origin", origin]);

let failed = 0;
await Promise.all(servers.map(async ([kind, server], n) => {
  for (const [name, lines] of Object.entries(forged)) {
    const seen = await seenBy(server, lines);
    if (seen !== real) failed++;
    console.log(`${seen === real ? "ok  " : "FAIL"} ${kind} ${n + 1}: ${name}${seen === real ? "" : ` -> ${seen}`}`);
  }
}));
console.log(failed ? `${failed} FAILED: the app does not see this computer's address ${real}` : `All good: the app sees this computer's real address (${real}).`);
console.log(`Then open ${site}/api/client-address on a phone using mobile data: it must show a different address.`);
process.exit(failed ? 1 : 0);
