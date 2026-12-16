import { beforeAll, describe, expect, it } from "vitest";
import { credentialsSchema } from "@/features/login/schema";
import { hashCode, newActivationCode } from "./codes";
import { countAttempt, LOCK_MS, releaseAttempt, type Attempts } from "./lockout";
import { checkCredentials, type LoginStore, type LoginUser } from "./login";

const code = newActivationCode();
const good = { matricule: "212131000001", birthDate: "2004-05-01", code };
let user: LoginUser;
beforeAll(async () => {
  user = { id: "u1", birthDate: good.birthDate, activationCodeHash: await hashCode(code), suspendedAt: null };
});

function memoryStore(found: () => LoginUser | undefined): LoginStore {
  const rows = new Map<string, Attempts>();
  return {
    async hit(key, limit, now) {
      const { allowed, state } = countAttempt(rows.get(key), now, limit);
      rows.set(key, state);
      return allowed;
    },
    async release(key, limit) {
      const row = rows.get(key);
      if (row) rows.set(key, releaseAttempt(row, limit));
    },
    async clear(key) { rows.delete(key); },
    async findByMatricule(m) { return m === good.matricule ? found() : undefined; },
  };
}

const now = new Date("2026-12-16T10:00:00Z");

describe("checkCredentials", () => {
  it("accepts the right details, with spaces and lower case in the code", async () => {
    const typed = `${code.slice(0, 4).toLowerCase()} ${code.slice(4)}`;
    expect(await checkCredentials(memoryStore(() => user), { ...good, code: typed }, "1.1.1.1", now)).toEqual({ ok: true, userId: "u1" });
  });
  it("answers the same for every kind of wrong detail", async () => {
    const cases = [{ ...good, matricule: "999" }, { ...good, birthDate: "2004-05-02" }, { ...good, code: "WRONGWRG" }];
    for (const input of cases) expect(await checkCredentials(memoryStore(() => user), input, "1.1.1.1", now)).toEqual({ ok: false, code: "invalid" });
    const suspended = memoryStore(() => ({ ...user, suspendedAt: now }));
    expect(await checkCredentials(suspended, good, "1.1.1.1", now)).toEqual({ ok: false, code: "invalid" });
  });
  it("locks after 5 failures, even for the right code, then unlocks after 15 minutes", async () => {
    const store = memoryStore(() => user);
    for (let i = 0; i < 5; i++) await checkCredentials(store, { ...good, code: "WRONGWRG" }, "1.1.1.1", now);
    expect(await checkCredentials(store, good, "1.1.1.1", now)).toEqual({ ok: false, code: "locked" });
    expect((await checkCredentials(store, good, "2.2.2.2", now)).ok).toBe(true);
    expect((await checkCredentials(store, good, "1.1.1.1", new Date(now.getTime() + LOCK_MS + 1))).ok).toBe(true);
  });
  it("does not lock a shared IP after many successful logins", async () => {
    const store = memoryStore(() => user);
    for (let i = 0; i < 25; i++) expect((await checkCredentials(store, good, "3.3.3.3", now)).ok).toBe(true);
  });
});

describe("credentialsSchema", () => {
  it("normalises the matricule and rejects an impossible date", () => {
    expect(credentialsSchema.parse({ ...good, matricule: "  ab1234 " }).matricule).toBe("AB1234");
    expect(credentialsSchema.safeParse({ ...good, birthDate: "2004-02-30" }).success).toBe(false);
  });
});
