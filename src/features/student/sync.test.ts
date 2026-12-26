import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { stubBrowser } from "../../../test/browser";
import type { StudentOp, StudentState } from "./rules";

beforeEach(() => { vi.resetModules(); stubBrowser(); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });
const event = (id: string, title = "Examen") => ({ id, date: "2027-01-10", type: "exam" as const, title });

/** The real rules behind a pretend server. */
async function setup() {
  const [sync, rules, storage, keep] = [await import("./sync"), await import("./rules"), await import("@/lib/storage"), await import("@/lib/keep")];
  const server = { state: rules.emptyState(), status: 200, bodies: [] as string[] };
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url !== "/api/rafiqi/state") return Response.json({ ok: true });
    if (server.status !== 200) return Response.json({ error: "x" }, { status: server.status });
    if (init?.body) {
      server.bodies.push(init.body as string);
      const b = JSON.parse(init.body as string) as { op: string; state: StudentState; ops: StudentOp[] };
      server.state = b.op === "import" ? rules.merge(server.state, rules.stateSchema.parse(b.state)) : b.ops.map((o) => rules.opSchema.parse(o)).reduce(rules.apply, server.state);
    }
    return Response.json({ state: server.state });
  }));
  const connect = async (who = "M1") => { let got: StudentState | undefined; const stop = sync.connect(who, (s) => { got = s; sync.keepOnDevice(s); }); await vi.waitFor(() => { if (!got) throw new Error("not yet"); }, 300).catch(() => {}); stop(); return got; };
  const flow = { started: true, messages: [{ text: "MARQUE" }], answered: {}, past: [], misses: 0, profile: { language: "fr", name: "MARQUE", origin: "foreign", country: "MARQUE", arrival: "here", studyLang: "MARQUE", living: "MARQUE", city: "31", university: "USTO", access: ["MARQUE"], accessPrefs: ["MARQUE"], seeking: [], offering: [] } };
  keep.writeKept("rafiqi.flow.v1", JSON.stringify(flow));
  storage.saveDash({ done: ["enroll", "residence"], skipped: ["bank"], phrase: 3 });
  storage.saveHub({ ...storage.defaultHub, favs: ["b1"], events: [event("u1"), event("join-x", "Exemple"), event("u2", "x".repeat(300))] });
  return { sync, rules, storage, keep, server, connect };
}

it("without the consent nothing leaves the device and nothing changes on it", async () => {
  const { sync, storage, keep, server, connect } = await setup();
  await connect();
  sync.record(sync.deviceState(), sync.deviceState({ ...storage.loadDash(), done: ["card"] }));
  expect(server.bodies).toEqual([]);
  expect(keep.readKept(keep.SYNC_KEY)).toBeNull();
  expect(storage.loadDash().done).toEqual(["enroll", "residence"]);
});

it("sends no origin, access need or foreigner's step, and loses nothing that stays on the device", async () => {
  const { storage, keep, server, connect } = await setup();
  await keep.setConsent("rafiqi_personnalisation", true);
  server.state.favourites = ["avantage:from-phone"];
  await connect();
  const sent = server.bodies.join();
  expect(sent).toContain('"u1"');
  expect(sent).not.toMatch(/MARQUE|foreign|residence|bank|Exemple|xxx/);
  expect(storage.loadDash()).toEqual({ done: ["residence", "enroll"], skipped: ["bank"], phrase: 3 });
  expect(storage.loadHub().events.map((e) => e.id)).toEqual(["join-x", "u2", "u1"]);
  expect(storage.loadHub().favs).toEqual(["from-phone", "b1"]);
  // Once only.
  await connect();
  expect(server.bodies.filter((b) => b.includes('"import"'))).toHaveLength(1);
});

it("a change made while the server is down arrives later, before its list is taken", async () => {
  const { sync, storage, keep, server, connect } = await setup();
  await keep.setConsent("rafiqi_personnalisation", true);
  await connect();
  server.status = 500;
  const before = sync.deviceState();
  storage.saveHub({ ...storage.loadHub(), events: [], favs: ["b1", "b2"] });
  sync.record(before, sync.deviceState());
  await connect();
  expect(storage.loadHub().favs).toEqual(["b1", "b2"]);
  server.status = 200;
  await connect();
  expect(server.state).toMatchObject({ reminders: [], favourites: ["avantage:b1", "avantage:b2"] });
  expect(storage.loadHub().favs).toEqual(["b1", "b2"]);
});

it("withdrawing cuts the link and keeps the lists here; another account is never mixed in", async () => {
  const { storage, keep, server, connect } = await setup();
  await keep.setConsent("rafiqi_personnalisation", true);
  await connect("M1");
  const n = server.bodies.length;
  await connect("M2");
  expect(server.bodies).toHaveLength(n);
  await keep.setConsent("rafiqi_personnalisation", false);
  expect(keep.readKept(keep.SYNC_KEY)).toBeNull();
  await connect("M1");
  expect(server.bodies).toHaveLength(n);
  expect(storage.loadHub().favs).toEqual(["b1"]);
});

it("rules: an operation received twice changes nothing more, and `changes` leads from one state to the other", async () => {
  const { rules } = await setup();
  const from: StudentState = { profile: { language: "fr" }, steps: { card: "done", enroll: "later" }, reminders: [event("a"), event("b")], favourites: ["x", "y"] };
  const to: StudentState = { profile: { language: "ar" }, steps: { enroll: "done" }, reminders: [event("b", "Autre"), event("c")], favourites: ["y", "z"] };
  const ops = rules.changes(from, to), once = ops.reduce(rules.apply, from);
  expect(once).toEqual(to);
  expect(ops.reduce(rules.apply, once)).toEqual(to);
  expect(rules.changes(to, to)).toEqual([]);
});
