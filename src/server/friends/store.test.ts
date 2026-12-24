import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PICKUP_ENABLED } from "@/features/companion/pickup";
import { acceptancesFor, acceptRequest, createRequest, deleteRequest, forgetStudent, listRequests } from "./store";

const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const form = { consent: true, skills: ["Maths"], languages: [], want: "", about: "" };
const student = (id: string) => ({ id, matricule: id, birthDate: "2001-02-03" });
const answer = { name: "Someone", whatsapp: "0550 12 34 56", message: "" };
let dir: string;
const file = () => path.join(dir, "amitie.json");

beforeEach(async () => { dir = await mkdtemp(path.join(tmpdir(), "rafiqi-")); vi.stubEnv("RAFIQI_DATA_DIR", dir); });
afterEach(async () => { vi.unstubAllEnvs(); await rm(dir, { recursive: true, force: true }); });

describe("airport pickup while it is off", () => {
  // Turning it on needs identity checks on both sides first: see docs/SECURITY.md, RAF-07.
  it("is off", () => expect(PICKUP_ENABLED).toBe(false));

  it("no longer passes on the contacts of people who had offered to meet someone", async () => {
    const mine = await createRequest({ ...form, kind: "amitie" }, student("a"));
    await acceptRequest({ ...answer, id: mine.id }, student("b"));
    expect(await acceptancesFor(mine)).toHaveLength(1);
    const [old] = JSON.parse(await readFile(file(), "utf8"));
    await writeFile(file(), JSON.stringify([{ ...old, kind: "rapide", date: tomorrow() }]));
    expect(await acceptancesFor(mine)).toEqual([]);
  });

  it("refuses a new request and stores nothing", async () => {
    // async wrapper: the refusal may be thrown before a promise exists
    await expect((async () => createRequest({ ...form, kind: "rapide", date: tomorrow() }, student("a")))()).rejects.toMatchObject({ code: "not_found" });
    await expect(readFile(file(), "utf8")).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("hides a request published before, refuses answers to it, and lets its owner delete it", async () => {
    const { id, token } = await createRequest({ ...form, kind: "amitie" }, student("a"));
    const [old] = JSON.parse(await readFile(file(), "utf8"));
    await writeFile(file(), JSON.stringify([{ ...old, kind: "rapide", date: tomorrow() }]));

    expect(await listRequests("rapide")).toEqual([]);
    await expect(acceptRequest({ ...answer, id }, student("b"))).rejects.toMatchObject({ code: "not_found" });
    await deleteRequest({ id, token });
    expect(JSON.parse(await readFile(file(), "utf8"))).toEqual([]);
  });

  it("erases what a removed student published, answered and reported", async () => {
    const gone = await createRequest({ ...form, kind: "amitie" }, student("a"));
    const kept = await createRequest({ ...form, kind: "amitie" }, student("b"));
    await acceptRequest({ ...answer, id: kept.id }, student("a"));
    await acceptRequest({ ...answer, id: kept.id }, student("c"));
    await forgetStudent("a");
    expect(await listRequests("amitie")).toMatchObject([{ id: kept.id, accepted: 1 }]);
    await expect(acceptancesFor(gone)).rejects.toMatchObject({ code: "not_found" });
  });

  it("keeps friendship requests working", async () => {
    const { id } = await createRequest({ ...form, kind: "amitie" }, student("a"));
    await acceptRequest({ ...answer, id }, student("b"));
    expect(await listRequests("amitie")).toMatchObject([{ id, accepted: 1 }]);
  });
});
