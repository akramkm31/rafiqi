import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { access, mkdir, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { listMembers, type Member } from "@/server/desk/members";

/** Server session for a student who signed in through /api/members (students the administration added). */
export const COOKIE = "rafiqi_student";
/**
 * A student stays signed in until they sign out. Browsers keep a cookie 400 days at most, so it is made again on use
 * (`renewedCookie`): only a device left unused that long has to sign in again. A sign-out, a new password, or the
 * removal of the student still ends it at once.
 */
const DAYS = 400;
const LIFETIME = DAYS * 86_400_000;
const RENEW_AFTER = 86_400_000;

const dataDir = () => process.env.RAFIQI_DATA_DIR || path.join(homedir(), ".rafiqi-data");
/** One empty file per session ended by a sign-out. */
const endedDir = () => path.join(dataDir(), "student-ended");

async function secret() {
  const file = path.join(dataDir(), "student-secret");
  await mkdir(dataDir(), { recursive: true });
  await writeFile(file, randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 }).catch((e: NodeJS.ErrnoException) => { if (e.code !== "EEXIST") throw e; });
  return readFile(file, "utf8");
}

/** The birth date and password are signed in: correcting the first or resetting the second ends the sessions. */
const sign = async (value: string, m: Member) => createHmac("sha256", await secret()).update(`${value}.${m.birthDate}.${m.passwordHash}`).digest();

/** Signs a text of ours that is not tied to a student (the consent cookie). */
export const signText = async (value: string) => createHmac("sha256", await secret()).update(value).digest("hex");
export const sameMac = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

const attrs = () => `Path=/api; HttpOnly; SameSite=Strict${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

export async function studentCookie(m: Member, sid = randomBytes(16).toString("hex")) {
  const value = `${Date.now() + LIFETIME}.${sid}.${m.id}`;
  return `${COOKIE}=${value}.${(await sign(value, m)).toString("hex")}; Max-Age=${LIFETIME / 1000}; ${attrs()}`;
}

export const clearStudentCookie = () => `${COOKIE}=; Max-Age=0; ${attrs()}`;

export const cookieAttributes = attrs;

export const cookieValue = (request: Request, name: string) =>
  request.headers.get("cookie")?.split(";").map((c) => c.trim()).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);

/**
 * Marks a device where a student signed in. It opens nothing: it only gives that device its own allowance of
 * tries (see ./limits.ts), and it is tied to that one student.
 */
const DEVICE = "rafiqi_device";
const signDevice = async (nonce: string, m: Member) => createHmac("sha256", await secret()).update(`device.${nonce}.${m.id}`).digest();
export async function deviceCookie(m: Member) {
  const nonce = randomBytes(16).toString("hex");
  return `${DEVICE}=${nonce}.${(await signDevice(nonce, m)).toString("hex")}; Max-Age=${180 * 86_400}; ${attrs().replace("Path=/api", "Path=/api/members")}`;
}
export async function knownDevice(request: Request, m: Member | undefined) {
  const [nonce, mac] = cookieValue(request, DEVICE)?.split(".") ?? [];
  if (!m || !/^[0-9a-f]{32}$/.test(nonce ?? "") || !/^[0-9a-f]{64}$/.test(mac ?? "")) return undefined;
  return timingSafeEqual(Buffer.from(mac, "hex"), await signDevice(nonce, m)) ? nonce : undefined;
}

function readCookie(request: Request) {
  const [exp, sid, id, mac] = cookieValue(request, COOKIE)?.split(".") ?? [];
  if (!exp || !sid || !id || !mac || !/^\d+$/.test(exp) || !/^[0-9a-f]{32}$/.test(sid) || !/^[0-9a-f]{64}$/.test(mac)) return undefined;
  return { exp, sid, id, mac };
}

/** The signed-in student, or undefined. Removing a student from the administration ends their sessions. */
export async function getStudent(request: Request): Promise<Member | undefined> {
  const c = readCookie(request);
  if (!c || Number(c.exp) < Date.now()) return undefined;
  const m = (await listMembers()).find((x) => x.id === c.id);
  if (!m?.passwordHash || !timingSafeEqual(Buffer.from(c.mac, "hex"), await sign(`${c.exp}.${c.sid}.${c.id}`, m))) return undefined;
  try {
    await access(path.join(endedDir(), c.sid));
    return undefined;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return m;
    throw e;
  }
}

/** A later end for a session just checked by `getStudent`, once a day. Same session number: its sign-out ends every copy. */
export async function renewedCookie(request: Request, m: Member): Promise<string | undefined> {
  const c = readCookie(request);
  return c && c.id === m.id && Number(c.exp) - Date.now() < LIFETIME - RENEW_AFTER ? studentCookie(m, c.sid) : undefined;
}

/** Ends this session on the server too, so a copied cookie stops working. */
export async function endStudentSession(request: Request) {
  const c = readCookie(request);
  if (!c || !(await getStudent(request))) return;
  await mkdir(endedDir(), { recursive: true });
  for (const name of await readdir(endedDir())) {
    const file = path.join(endedDir(), name);
    const s = await stat(file).catch(() => undefined);
    // No copy of a session outlives this: the last one was made before its sign-out.
    if (s && Date.now() - s.mtimeMs > LIFETIME + RENEW_AFTER) await unlink(file).catch(() => {});
  }
  await writeFile(path.join(endedDir(), c.sid), "", { mode: 0o600 });
}
