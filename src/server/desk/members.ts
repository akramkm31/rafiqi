import { createHash, randomUUID } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { normalizeMatricule } from "@/lib/account";
import { DeskError } from "@/server/desk/store";
import { withLock } from "@/server/friends/lock";
import { newActivationCode, normalizeCode, verifyCode, hashCode } from "@/server/auth/codes";

/** Students the administration has allowed to log in. Personal data: kept in the server's data folder, never in the code. */
export interface Member {
  id: string; matricule: string; birthDate: string; firstName?: string; lastName?: string;
  /** Set by the student at activation. Without it there is no sign-in. */
  passwordHash?: string;
  /** One-time code handed over by the administration, stored hashed. */
  activationHash?: string; activationExpires?: number;
}
/** What the administration screen gets: never a hash. */
export type AdminMember = Pick<Member, "id" | "matricule" | "birthDate" | "firstName" | "lastName"> & { active: boolean; pending: boolean };

export const CODE_DAYS = 14;

const dir = () => process.env.RAFIQI_DATA_DIR || path.join(homedir(), ".rafiqi-data");
const file = () => path.join(dir(), "members.json");

export async function listMembers(): Promise<Member[]> {
  try {
    return JSON.parse(await readFile(file(), "utf8")) as Member[];
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}

export const adminMembers = async (): Promise<AdminMember[]> =>
  (await listMembers()).map(({ id, matricule, birthDate, firstName, lastName, passwordHash, activationExpires }) =>
    ({ id, matricule, birthDate, firstName, lastName, active: !!passwordHash, pending: (activationExpires ?? 0) > Date.now() }));

/** One change at a time, also between server processes. Nothing is written when `fn` throws or returns false. */
function change(fn: (all: Member[]) => boolean | void): Promise<boolean> {
  return withLock(path.join(dir(), "members-lock"), async () => {
    const all = await listMembers();
    if (fn(all) === false) return false;
    await writeFile(`${file()}.tmp`, JSON.stringify(all), { mode: 0o600 });
    await rename(`${file()}.tmp`, file());
    return true;
  });
}

const validDate = (s: string) => /^(19|20)\d\d-\d\d-\d\d$/.test(s) && new Date(`${s}T00:00:00Z`).toJSON()?.startsWith(s);
const name = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 80) : "") || undefined;

export function addMember(input: Record<string, unknown>) {
  const matricule = normalizeMatricule(typeof input.matricule === "string" ? input.matricule : "");
  const birthDate = typeof input.birthDate === "string" ? input.birthDate : "";
  if (!/^[A-Z0-9/-]{4,40}$/.test(matricule) || !validDate(birthDate)) throw new DeskError("validation", 400);
  return change((all) => {
    const member = { matricule, birthDate, firstName: name(input.firstName), lastName: name(input.lastName) };
    const i = all.findIndex((m) => m.matricule === matricule);
    if (i < 0) all.push({ id: randomUUID(), ...member });
    else all[i] = { ...all[i], ...member };
  });
}

/**
 * A new one-time code, shown once to the administrator who hands it to the student in person.
 * Also the recovery path: it removes the old password, which ends the sessions opened with it.
 */
export async function issueActivationCode(id: string) {
  const code = newActivationCode();
  const activationHash = await hashCode(code);
  await change((all) => {
    const m = all.find((x) => x.id === id);
    if (!m) throw new DeskError("unknown", 404);
    delete m.passwordHash;
    m.activationHash = activationHash;
    m.activationExpires = Date.now() + CODE_DAYS * 86_400_000;
  });
  return code;
}

// Compared against when there is no code to check, so every refusal takes the same time.
const decoy = hashCode(createHash("sha256").update(randomUUID()).digest("hex"));

/** The student, when the number, birth date and code all match. The code stays usable until `activate`. */
export async function checkActivation(matricule: string, birthDate: string, code: string, now = Date.now()) {
  const m = (await listMembers()).find((x) => x.matricule === matricule);
  const ok = await verifyCode(normalizeCode(code), m?.activationHash ?? (await decoy));
  return ok && m?.activationHash && m.birthDate === birthDate && (m.activationExpires ?? 0) > now ? m : undefined;
}

/** Uses the code up and stores the password. Undefined when another request used it first. */
export async function activate(checked: Member, passwordHash: string): Promise<Member | undefined> {
  let done: Member | undefined;
  await change((all) => {
    const m = all.find((x) => x.id === checked.id);
    if (!m || m.activationHash !== checked.activationHash || m.birthDate !== checked.birthDate) return false;
    delete m.activationHash;
    delete m.activationExpires;
    m.passwordHash = passwordHash;
    done = m;
  });
  return done;
}

export function removeMember(id: string) {
  return change((all) => {
    const i = all.findIndex((m) => m.id === id);
    if (i < 0) throw new DeskError("unknown", 404);
    all.splice(i, 1);
  });
}
