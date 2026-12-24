import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { access, mkdir, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { hashCode, verifyCode } from "../auth/codes";
import { createLimiter } from "../limit";
import { matchStep } from "../auth/totp";
import { appendEntry, readLog, type LogEntry } from "./audit-log";
import { isDeskRole, type DeskRole } from "./permissions";

/**
 * Administration access: one account per person, personal code plus authenticator code.
 * Accounts are only in the server variable RAFIQI_ADMINS (`npm run admin:add`), never in the code.
 * Without a valid value nobody can sign in. Removing or changing an account ends its sessions.
 * An account without a known `role` gets no access at all (see ./permissions.ts).
 */
interface Account { id: string; password: string; totp: string; role?: string }

const valid = (a: Partial<Account> | null) =>
  /^[a-z0-9_-]{3,40}$/.test(String(a?.id)) && /^[0-9a-f]{32}:[0-9a-f]{64}$/.test(String(a?.password)) && /^[A-Z2-7]{32,64}$/.test(String(a?.totp));

/** Empty when the variable is absent or has any mistake in it: a half-read list is never used. */
function accounts(): Account[] {
  try {
    const list: unknown = JSON.parse(process.env.RAFIQI_ADMINS || "[]");
    if (Array.isArray(list) && list.every(valid) && new Set(list.map((a: Account) => a.id)).size === list.length) return list as Account[];
  } catch {}
  console.error("desk admin: RAFIQI_ADMINS is not valid, sign-in is closed");
  return [];
}

export const isConfigured = () => accounts().length > 0;

export const COOKIE = "rafiqi_admin";
const HOURS = 12;

const dataDir = () => process.env.RAFIQI_DATA_DIR || path.join(homedir(), ".rafiqi-data");
/** One empty file per used authenticator code and per ended session. */
const usedDir = () => path.join(dataDir(), "desk-used");

let secret: Promise<string> | undefined;
/** Signs the session cookie. Random, created on the server on first use, kept with the data. */
function getSecret() {
  return (secret ??= (async () => {
    const file = path.join(dataDir(), "desk-secret-v2");
    await mkdir(dataDir(), { recursive: true });
    await writeFile(file, randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 }).catch((e: NodeJS.ErrnoException) => { if (e.code !== "EEXIST") throw e; });
    return readFile(file, "utf8");
  })().catch((e) => { secret = undefined; throw e; }));
}

const sign = async (value: string, a: Account) => createHmac("sha256", await getSecret()).update(`${value}.${a.password}.${a.totp}.${a.role}`).digest();

/** False when the marker was already there. Exclusive creation holds even between two server processes. */
async function mark(name: string) {
  await mkdir(usedDir(), { recursive: true });
  try {
    await writeFile(path.join(usedDir(), name), "", { flag: "wx", mode: 0o600 });
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw e;
  }
}

/** Markers older than a whole session are of no use any more. */
async function sweep() {
  for (const name of await readdir(usedDir()).catch(() => [])) {
    const file = path.join(usedDir(), name);
    const s = await stat(file).catch(() => undefined);
    if (s && Date.now() - s.mtimeMs > (HOURS + 1) * 3600_000) await unlink(file).catch(() => {});
  }
}

// Checked when the name is unknown, so both cases take the same time.
const decoy = hashCode("no-such-account");

/** The account id, or undefined. An authenticator code works once. */
export async function checkLogin(id: unknown, password: unknown, otp: unknown) {
  if (typeof id !== "string" || typeof password !== "string" || typeof otp !== "string" || password.length > 100) return undefined;
  const account = accounts().find((a) => a.id === id.trim().toLowerCase());
  const passwordMatches = await verifyCode(password, account?.password ?? (await decoy));
  const step = account && matchStep(account.totp, otp.trim(), null);
  if (!account || !passwordMatches || step === undefined) return undefined;
  await sweep();
  return (await mark(`otp-${account.id}-${step}`)) ? account.id : undefined;
}

const attrs = () => `Path=/api/desk/admin; HttpOnly; SameSite=Strict${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

function readCookie(request: Request) {
  const raw = request.headers.get("cookie")?.split(";").map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`));
  const [exp, sid, id, mac] = raw?.slice(COOKIE.length + 1).split(".") ?? [];
  if (!exp || !sid || !id || !mac || !/^\d+$/.test(exp) || !/^[0-9a-f]{32}$/.test(sid) || !/^[0-9a-f]{64}$/.test(mac)) return undefined;
  return { exp, sid, id, mac };
}

export async function sessionCookie(id: string) {
  const account = accounts().find((a) => a.id === id);
  if (!account) throw new Error("desk admin: no such account");
  const value = `${Date.now() + HOURS * 3600_000}.${randomBytes(16).toString("hex")}.${id}`;
  return `${COOKIE}=${value}.${(await sign(value, account)).toString("hex")}; Max-Age=${HOURS * 3600}; ${attrs()}`;
}

export const roleOf = (id: string): DeskRole | undefined => {
  const role = accounts().find((a) => a.id === id)?.role;
  return isDeskRole(role) ? role : undefined;
};

export const clearCookie = () => `${COOKIE}=; Max-Age=0; ${attrs()}`;

export async function getSession(request: Request): Promise<{ id: string; role: DeskRole } | undefined> {
  const c = readCookie(request);
  if (!c || Number(c.exp) < Date.now()) return undefined;
  const account = accounts().find((a) => a.id === c.id);
  if (!account || !isDeskRole(account.role) || !timingSafeEqual(Buffer.from(c.mac, "hex"), await sign(`${c.exp}.${c.sid}.${c.id}`, account))) return undefined;
  try {
    await access(path.join(usedDir(), `out-${c.sid}`));
    return undefined;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { id: account.id, role: account.role };
    throw e;
  }
}

export const isAdmin = async (request: Request) => !!(await getSession(request));

/** Ends this session on the server too, so a copied cookie stops working. */
export async function endSession(request: Request) {
  const c = readCookie(request);
  if (c && (await getSession(request))) await mark(`out-${c.sid}`);
}

/** One line per administration event. Never the content of a message, a student's name or a code. */
export async function logAdmin(request: Request, ip: string, entry: Pick<LogEntry, "action" | "outcome" | "target" | "meta"> & { who?: string }) {
  const c = readCookie(request);
  const session = await getSession(request);
  const { who, target, ...rest } = entry;
  const admin = who ?? session?.id;
  await mkdir(dataDir(), { recursive: true });
  await appendEntry(dataDir(), await getSecret(), { at: new Date().toISOString(), ip: ip.slice(0, 64), admin, role: admin ? roleOf(admin) : undefined, session: admin ? c?.sid.slice(0, 8) : undefined, target: target?.slice(0, 64), ...rest });
}

const views = createLimiter(1, 15 * 60_000);
/**
 * The open screen asks again every 30 seconds. A read is logged when the session sees something new
 * (`seen` identifies the data), and at least every 15 minutes while the screen stays open.
 */
export async function logRead(request: Request, ip: string, seen: string, meta: LogEntry["meta"]) {
  const key = createHash("sha256").update(`${readCookie(request)?.sid}|${seen}`).digest("base64url");
  if (!views.take(key)) return;
  await logAdmin(request, ip, { action: "read", outcome: "ok", meta }).catch((e) => { views.release(key); throw e; });
}
/** For super administrators only: the route checks the permission. */
export const adminLog = async () => readLog(dataDir(), await getSecret());
