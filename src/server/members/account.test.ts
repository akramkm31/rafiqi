import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { hashPassword } from "./credentials";

vi.mock("next/server", () => ({ connection: async () => {} }));
const dir = mkdtempSync(path.join(tmpdir(), "erase-"));
process.env.RAFIQI_DATA_DIR = dir;
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const PASSWORD = "a long test password";
let ip = 1;
const call = async (route: "account" | "members" | "desk" | "consents", body: object, cookie = "") => {
  const mod = { account: () => import("@/app/api/account/route"), members: () => import("@/app/api/members/route"), desk: () => import("@/app/api/desk/route"), consents: () => import("@/app/api/consents/route") }[route];
  const res = await (await mod()).POST(new Request(`http://x.test/api/${route}`, { method: "POST", headers: { "x-forwarded-for": `42.0.0.${ip++}`, cookie }, body: JSON.stringify(body) }));
  return { status: res.status, cookie: res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; "), set: res.headers.getSetCookie().join("|"), body: await res.json() };
};
beforeEach(async () => {
  const passwordHash = await hashPassword(PASSWORD);
  writeFileSync(path.join(dir, "members.json"), JSON.stringify(["A", "B"].map((x) => ({ id: `id${x}`, matricule: `TEST${x}000`, birthDate: "2004-01-01", passwordHash }))));
  for (const f of ["amitie.json"]) writeFileSync(path.join(dir, f), "[]");
});
const signIn = async (x: string) => (await call("members", { matricule: `TEST${x}000`, password: PASSWORD })).cookie;
const erase = (body: object, cookie = "") => call("account", { op: "erase", account: false, receipts: [], posts: [], ...body }, cookie);

it("RAF-17: erases the caller's posts and account after the password, and nobody else's", async () => {
  const friends = await import("@/server/friends/store"), members = await import("@/server/desk/members");
  const post = (id: string) => friends.createRequest({ kind: "amitie", consent: true, skills: ["x"], languages: [] }, { id, matricule: id, birthDate: "2004-01-01" });
  await post("idA"); await post("idB");
  const cookie = await signIn("A");
  expect(cookie).not.toBe("");
  expect((await erase({ account: true, password: PASSWORD })).status).toBe(401);
  expect((await erase({ account: true, password: "wrong" }, cookie)).status).toBe(403);
  expect(await friends.listRequests("amitie")).toHaveLength(2);
  expect((await erase({ account: true, password: PASSWORD }, cookie)).status).toBe(200);
  expect(await friends.listRequests("amitie")).toHaveLength(1);
  expect((await members.listMembers()).map((m) => m.id)).toEqual(["idB"]);
  expect((await erase({ account: true, password: PASSWORD }, cookie)).status).toBe(401); // the session died with it
});

it("RAF-17: another person's proof erases nothing", async () => {
  const friends = await import("@/server/friends/store");
  const mine = await friends.createRequest({ kind: "amitie", consent: true, skills: ["x"], languages: [] }, { id: "idB", matricule: "b", birthDate: "2004-01-01" });
  expect((await erase({ posts: [{ id: mine.id, token: "x".repeat(43) }] })).status).toBe(200);
  expect(await friends.listRequests("amitie")).toHaveLength(1);
});

it("RAF-14: after signing out the same cookie opens nothing", async () => {
  const cookie = await signIn("A");
  const { getStudent } = await import("./session");
  const ask = () => getStudent(new Request("http://x.test/", { headers: { cookie } }));
  expect((await ask())?.id).toBe("idA");
  const { DELETE } = await import("@/app/api/members/route");
  expect((await DELETE(new Request("http://x.test/api/members", { method: "DELETE", headers: { cookie } }))).ok).toBe(true);
  expect(await ask()).toBeUndefined();
});

it("RAF-21: a health question is refused without the consent, even by a direct call, and the answer is dated", async () => {
  const ticket = { op: "send", input: { kind: "help", category: "health", message: "a question", lang: "fr" } };
  expect(await call("desk", ticket)).toMatchObject({ status: 403, body: { error: "consent" } });
  const yes = await call("consents", { v: "2026-12", granted: ["health"], refused: ["assistant"] });
  expect(yes.set).toMatch(/HttpOnly/);
  expect((await call("desk", ticket, yes.cookie)).status).toBe(200);
  const cookie = await signIn("A");
  await call("consents", { v: "2026-12", granted: ["health"], refused: [] }, cookie);
  // Withdrawn on the record: the older cookie of the device no longer counts.
  await call("consents", { v: "2026-12", granted: [], refused: ["health"] }, cookie);
  expect((await call("desk", ticket, `${cookie}; ${yes.cookie}`)).status).toBe(403);
});
