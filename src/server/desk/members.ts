import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { normalizeMatricule } from "@/lib/account";
import { DeskError } from "@/server/desk/store";

/** Students the administration has allowed to log in. Personal data: kept in the server's data folder, never in the code. */
export interface Member { id: string; matricule: string; birthDate: string; firstName?: string; lastName?: string }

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

let queue: Promise<unknown> = Promise.resolve();
function change(fn: (all: Member[]) => void): Promise<void> {
  const run = queue.then(async () => {
    const all = await listMembers();
    fn(all);
    await mkdir(dir(), { recursive: true });
    await writeFile(`${file()}.tmp`, JSON.stringify(all), { mode: 0o600 });
    await rename(`${file()}.tmp`, file());
  });
  queue = run.catch(() => {});
  return run;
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
    else all[i] = { id: all[i].id, ...member };
  });
}

export function removeMember(id: string) {
  return change((all) => {
    const i = all.findIndex((m) => m.id === id);
    if (i < 0) throw new DeskError("unknown", 404);
    all.splice(i, 1);
  });
}
