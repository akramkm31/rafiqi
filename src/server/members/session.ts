import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { access, mkdir, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { listMembers, type Member } from "@/server/desk/members";

/**
 * Server session for a student who signed in through /api/members (students the administration added).
 * It is only as strong as that sign-in: student number + date of birth.
 */
export const COOKIE = "rafiqi_student";
const DAYS = 7;
const LIFETIME = DAYS * 86_400_000;

const dataDir = () => process.env.RAFIQI_DATA_DIR || path.join(homedir(), ".rafiqi-data");
/** One empty file per session ended by a sign-out. */
const endedDir = () => path.join(dataDir(), "student-ended");

async function secret() {
  const file = path.join(dataDir(), "student-secret");
  await mkdir(dataDir(), { recursive: true });
  await writeFile(file, randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 }).catch((e: NodeJS.ErrnoException) => { if (e.code !== "EEXIST") throw e; });
  return readFile(file, "utf8");
}

/** The birth date is signed in: correcting it in the administration ends the sessions opened with the old one. */
const sign = async (value: string, m: Member) => createHmac("sha256", await secret()).update(`${value}.${m.birthDate}`).digest();

const attrs = () => `Path=/api; HttpOnly; SameSite=Strict${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

export async function studentCookie(m: Member) {
  const value = `${Date.now() + LIFETIME}.${randomBytes(16).toString("hex")}.${m.id}`;
  return `${COOKIE}=${value}.${(await sign(value, m)).toString("hex")}; Max-Age=${LIFETIME / 1000}; ${attrs()}`;
}

export const clearStudentCookie = () => `${COOKIE}=; Max-Age=0; ${attrs()}`;

function readCookie(request: Request) {
  const raw = request.headers.get("cookie")?.split(";").map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`));
  const [exp, sid, id, mac] = raw?.slice(COOKIE.length + 1).split(".") ?? [];
  if (!exp || !sid || !id || !mac || !/^\d+$/.test(exp) || !/^[0-9a-f]{32}$/.test(sid) || !/^[0-9a-f]{64}$/.test(mac)) return undefined;
  return { exp, sid, id, mac };
}

/** The signed-in student, or undefined. Removing a student from the administration ends their sessions. */
export async function getStudent(request: Request): Promise<Member | undefined> {
  const c = readCookie(request);
  if (!c || Number(c.exp) < Date.now()) return undefined;
  const m = (await listMembers()).find((x) => x.id === c.id);
  if (!m || !timingSafeEqual(Buffer.from(c.mac, "hex"), await sign(`${c.exp}.${c.sid}.${c.id}`, m))) return undefined;
  try {
    await access(path.join(endedDir(), c.sid));
    return undefined;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return m;
    throw e;
  }
}

/** Ends this session on the server too, so a copied cookie stops working. */
export async function endStudentSession(request: Request) {
  const c = readCookie(request);
  if (!c || !(await getStudent(request))) return;
  await mkdir(endedDir(), { recursive: true });
  for (const name of await readdir(endedDir())) {
    const file = path.join(endedDir(), name);
    const s = await stat(file).catch(() => undefined);
    if (s && Date.now() - s.mtimeMs > LIFETIME) await unlink(file).catch(() => {});
  }
  await writeFile(path.join(endedDir(), c.sid), "", { mode: 0o600 });
}
