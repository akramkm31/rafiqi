import { expect, it } from "vitest";
import { countAttempt, LOCK_MS, releaseAttempt, type Attempts } from "./lockout";

const now = new Date("2026-12-24T10:00:00Z");
const later = (ms: number) => new Date(now.getTime() + ms);

it("locks at the limit, then opens again after the wait", () => {
  let state: Attempts | undefined;
  for (let i = 0; i < 5; i++) {
    const r = countAttempt(state, now, 5);
    expect(r.allowed).toBe(true);
    state = r.state;
  }
  expect(countAttempt(state, later(LOCK_MS - 1), 5).allowed).toBe(false);
  expect(countAttempt(state, later(LOCK_MS + 1), 5)).toMatchObject({ allowed: true, state: { count: 1 } });
});

it("a success gives its try back, so a shared address is not locked by successes", () => {
  let state: Attempts | undefined;
  for (let i = 0; i < 25; i++) {
    const r = countAttempt(state, now, 5);
    expect(r.allowed).toBe(true);
    state = releaseAttempt(r.state, 5);
  }
});
