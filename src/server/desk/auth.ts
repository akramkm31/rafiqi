import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

/**
 * Administration access: one long random key. Only its SHA-256 is here; the key itself is never in the code.
 * To change it, set RAFIQI_ADMIN_KEY_HASH on the server (or replace the constant) and redeploy.
 */
const KEY_HASH = "a8791d51cd86e78e220e541bff6e3f9eed345c51e65f1f0423e1af7d93157250";
/** `next dev` only, so the dashboard can be tried without the real key. */
const DEV_KEY = "rafiqi-local-test";

const sha = (s: string) => createHash("sha256").update(s).digest();
const keyHash = () => process.env.NODE_ENV === "development" ? sha(DEV_KEY) : Buffer.from(process.env.RAFIQI_ADMIN_KEY_HASH || KEY_HASH, "hex");

export const COOKIE = "rafiqi_admin";
const HOURS = 12;

let secret: Promise<string> | undefined;
/** Signs the session cookie. Random, created on the server on first use, kept with the data. */
function getSecret() {
  return (secret ??= (async () => {
    const dir = process.env.RAFIQI_DATA_DIR || path.join(homedir(), ".rafiqi-data");
    const file = path.join(dir, "desk-secret");
    await mkdir(dir, { recursive: true });
    await writeFile(file, randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 }).catch((e: NodeJS.ErrnoException) => { if (e.code !== "EEXIST") throw e; });
    return readFile(file, "utf8");
  })().catch((e) => { secret = undefined; throw e; }));
}

// Changing the key also ends every open session, because its hash is part of the signature.
const sign = async (exp: string) => createHmac("sha256", (await getSecret()) + keyHash().toString("hex")).update(exp).digest();

export const checkKey = (key: unknown) => {
  if (typeof key !== "string" || key.length > 300) return false;
  const expected = keyHash(), given = sha(key.trim());
  return expected.length === given.length && timingSafeEqual(given, expected);
};

const attrs = () => `Path=/api/desk/admin; HttpOnly; SameSite=Strict${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

export async function sessionCookie() {
  const exp = String(Date.now() + HOURS * 3600_000);
  return `${COOKIE}=${exp}.${(await sign(exp)).toString("hex")}; Max-Age=${HOURS * 3600}; ${attrs()}`;
}
export const clearCookie = () => `${COOKIE}=; Max-Age=0; ${attrs()}`;

export async function isAdmin(request: Request) {
  const raw = request.headers.get("cookie")?.split(";").map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`));
  const [exp, mac] = raw?.slice(COOKIE.length + 1).split(".") ?? [];
  if (!exp || !mac || !/^\d+$/.test(exp) || !/^[0-9a-f]{64}$/.test(mac) || Number(exp) < Date.now()) return false;
  return timingSafeEqual(Buffer.from(mac, "hex"), await sign(exp));
}
