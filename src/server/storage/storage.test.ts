import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isSealed, seal, unseal } from "@/server/crypto/vault";
import { levelOf } from "./disk";
import { QUOTAS, takeQuota } from "./quota";
import { createStore } from "./store";

const key = (id: string, n: number) => `${id}:${Buffer.alloc(32, n).toString("base64")}`;
let dir = "";
beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "store-")); vi.stubEnv("RAFIQI_DATA_DIR", dir); vi.stubEnv("RAFIQI_DATA_KEYS", key("a", 1)); vi.stubEnv("RAFIQI_TOTP_KEYS", key("t", 9)); });
afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

describe("RAF-15: AES-256-GCM", () => {
  it("uses a new nonce each time, and refuses a changed, moved or foreign value", () => {
    const one = seal("RAFIQI_DATA_KEYS", "members:1", "Amina"), two = seal("RAFIQI_DATA_KEYS", "members:1", "Amina");
    expect(one).not.toBe(two);
    expect(isSealed(one)).toBe(true);
    expect(one).not.toContain("Amina");
    expect(unseal("RAFIQI_DATA_KEYS", "members:1", one)).toBe("Amina");
    expect(() => unseal("RAFIQI_DATA_KEYS", "members:2", one)).toThrow();
    const parts = one.split(":"); parts[3] = `${parts[3][0] === "A" ? "B" : "A"}${parts[3].slice(1)}`;
    expect(() => unseal("RAFIQI_DATA_KEYS", "members:1", parts.join(":"))).toThrow();
    vi.stubEnv("RAFIQI_DATA_KEYS", key("a", 2));
    expect(() => unseal("RAFIQI_DATA_KEYS", "members:1", one)).toThrow();
  });
  it("a wrong key value stops everything rather than writing in clear, and is not shown", () => {
    vi.stubEnv("RAFIQI_DATA_KEYS", "SECRETVALUE");
    expect(() => seal("RAFIQI_DATA_KEYS", "x", "y")).toThrow(/^RAFIQI_DATA_KEYS is not valid$/);
  });
  it("encrypts older files, rotates the key, and can go back in clear on purpose", async () => {
    const at = path.join(dir, "people.json"), text = () => readFileSync(at, "utf8");
    writeFileSync(at, JSON.stringify({ people: [{ id: "1", name: "Amina" }] }));
    const store = createStore<{ people: { id: string; name: string }[] }>({ name: "people", lists: ["people"], lock: "people-lock" });
    expect((await store.read()).people[0].name).toBe("Amina");
    await store.maintain();
    expect(text()).not.toContain("Amina");
    expect(text()).toContain("v1:a:");
    vi.stubEnv("RAFIQI_DATA_KEYS", `${key("b", 2)},${key("a", 1)}`);
    await store.maintain();
    expect(text()).toContain("v1:b:");
    expect(text()).not.toContain("v1:a:");
    vi.stubEnv("RAFIQI_DATA_KEYS", key("b", 2));
    expect((await store.read()).people[0].name).toBe("Amina");
    vi.stubEnv("RAFIQI_DATA_PLAINTEXT", "rollback");
    await store.maintain();
    expect(JSON.parse(text())).toEqual({ people: [{ id: "1", name: "Amina" }] });
  });
});

it("RAF-18: an authenticator secret is sealed under its own key; one in clear is refused, and never logged", async () => {
  const { openTotp, sealTotp } = await import("@/server/auth/totp-vault");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const sealed = sealTotp("u1", "JBSWY3DPEHPK3PXP");
  expect(sealed).not.toContain("JBSWY3DPEHPK3PXP");
  expect(openTotp("u1", sealed)).toBe("JBSWY3DPEHPK3PXP");
  expect(() => openTotp("u2", sealed)).toThrow();
  expect(() => unseal("RAFIQI_DATA_KEYS", "users.totp:u1", sealed)).toThrow();
  expect(openTotp("u1", "JBSWY3DPEHPK3PXP")).toBeUndefined();
  expect(JSON.stringify(log.mock.calls)).not.toContain("JBSWY");
  log.mockRestore();
});

describe("RAF-11: nobody fills the storage for the others", () => {
  it("one student's ordinary requests stop, their urgent ones and other people's go on", async () => {
    const who = { student: "s", address: "1.1.1.1" }, now = 86_400_000 * 100;
    for (let i = 0; i < QUOTAS.ordinary.student.day; i++) expect(await takeQuota("ordinary", who, now)).toBe(true);
    expect(await takeQuota("ordinary", who, now)).toBe(false);
    expect(await takeQuota("urgent", who, now)).toBe(true);
    expect(await takeQuota("ordinary", { student: "other", address: "1.1.1.1" }, now)).toBe(true);
    expect(await takeQuota("ordinary", who, now + 86_400_000)).toBe(true);
    expect(readFileSync(path.join(dir, "quotas", "counts.json"), "utf8")).not.toContain("1.1.1.1");
  });
  it("the disk levels leave room at the end", () => {
    expect([levelOf(100, 500), levelOf(380, 500), levelOf(480, 500), levelOf(1, 500, 50)]).toEqual(["ok", "low", "critical", "critical"]);
  });
  it("with the inbox full for ordinary requests, an urgent report is still stored", async () => {
    vi.stubEnv("RAFIQI_DATA_MAX_MB", "0.01");
    writeFileSync(path.join(dir, "ballast"), "x".repeat(11_000));
    vi.resetModules();
    const { createTicket } = await import("@/server/desk/store");
    const { newTicketSchema } = await import("@/features/support/schema");
    const help = newTicketSchema.parse({ kind: "help", category: "procedure", message: "a question", lang: "fr" });
    const report = newTicketSchema.parse({ kind: "harassment", category: "other", message: "a report", lang: "fr" });
    await expect(createTicket(help)).rejects.toMatchObject({ code: "full" });
    await expect(createTicket(report)).resolves.toMatchObject({ id: expect.any(String) });
  });
});
