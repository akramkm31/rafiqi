import { execFileSync } from "node:child_process";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { accessCookie, codeFrom, codeOf, isOnline, readCode } from "./access";

const KEY = "k".repeat(40);
const asked = (cookie: string) => new Request("https://x/api", { headers: { cookie: cookie.split(";")[0] } });
beforeEach(() => { vi.stubEnv("REVISION_CODE_KEY", KEY); vi.stubEnv("REVISION_EN_LIGNE", "1"); vi.stubEnv("REVISION_CODES", "20"); });
afterEach(() => vi.unstubAllEnvs());

it("accepts a code however it is typed, and only the codes in use", () => {
  const code = codeOf(7, KEY);
  expect(code).toMatch(/^007-[0-9A-Z]{5}-[0-9A-Z]{5}$/);
  expect(readCode(code)).toBe(7);
  expect(readCode(` ${code.toLowerCase().replaceAll("-", " ").replaceAll("0", "o").replaceAll("1", "l")} `)).toBe(7);
  expect(readCode(codeOf(21, KEY))).toBeUndefined();
  expect(readCode(codeOf(0, KEY))).toBeUndefined();
  expect(readCode(codeOf(7, "z".repeat(40)))).toBeUndefined();
  expect(readCode(code.replace("007", "008"))).toBeUndefined();
  for (const bad of ["", "007", "007-AAAAA-AAAAA", "x".repeat(40)]) expect(readCode(bad)).toBeUndefined();
});

it("prints the same codes as the script", () => {
  const out = execFileSync(process.execPath, ["scripts/revision-codes.mjs", "3"], { env: { ...process.env, REVISION_CODE_KEY: KEY }, encoding: "utf8" });
  for (const n of [1, 2, 3]) expect(out).toContain(codeOf(n, KEY));
  expect(out).not.toContain(KEY);
});

it("keeps a session until its end, its code is turned off, or it is changed", () => {
  const cookie = accessCookie(7);
  expect(cookie).toMatch(/HttpOnly; SameSite=Strict/);
  expect(codeFrom(asked(cookie))).toBe(7);
  expect(codeFrom(asked(cookie), Date.now() + 31 * 86_400_000)).toBeUndefined();
  expect(codeFrom(asked(cookie.replace("=7.", "=8.")))).toBeUndefined();
  expect(codeFrom(new Request("https://x/api"))).toBeUndefined();
  vi.stubEnv("REVISION_CODES_OFF", "3, 7");
  expect(codeFrom(asked(cookie))).toBeUndefined();
  expect(readCode(codeOf(7, KEY))).toBeUndefined();
  vi.stubEnv("REVISION_CODES_OFF", "");
  vi.stubEnv("REVISION_CODE_KEY", "n".repeat(40));
  expect(codeFrom(asked(cookie))).toBeUndefined();
});

it("opens nothing on a wrong setting", () => {
  vi.stubEnv("REVISION_CODES_OFF", "sept");
  expect(readCode(codeOf(7, KEY))).toBeUndefined();
  vi.stubEnv("REVISION_CODES_OFF", "");
  vi.stubEnv("REVISION_CODES", "beaucoup");
  expect(readCode(codeOf(7, KEY))).toBeUndefined();
  vi.stubEnv("REVISION_CODE_KEY", "court");
  expect(isOnline()).toBe(false);
});

it("needs the database and a real AI in a built app", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("DATABASE_URL", ""); vi.stubEnv("GEMINI_API_KEY", "K"); vi.stubEnv("AI_PROVIDER", "");
  expect(isOnline()).toBe(false);
  vi.stubEnv("DATABASE_URL", "mysql://x");
  expect(isOnline()).toBe(true);
  vi.stubEnv("AI_PROVIDER", "fake");
  expect(isOnline()).toBe(false);
  expect(accessCookie(7)).toContain("; Secure");
});
