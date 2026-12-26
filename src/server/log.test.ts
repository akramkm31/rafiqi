import { DrizzleQueryError } from "drizzle-orm";
import { afterEach, expect, it, vi } from "vitest";
import { describeError, logError } from "./log";

afterEach(() => vi.restoreAllMocks());

it("a forced error shows no value, whatever carries it", () => {
  const cause = Object.assign(new Error("Duplicate entry 'MARQUE' for key"), { code: "ER_DUP_ENTRY" });
  const errors = [
    new DrizzleQueryError("insert into t values (?)", ["MARQUE message"], cause),
    new Error("MARQUE\n    at MARQUE (MARQUE.ts:1:1)\nMARQUE"),
    Object.assign(new Error("x"), { name: "MARQUE d'un étudiant", code: "MARQUE = 'x'" }),
    Object.assign(new Error("autre"), { stack: "Error: MARQUE.ts:3:4" }),
    "MARQUE", { message: "MARQUE" }, undefined, null,
  ];
  const out = vi.spyOn(console, "error").mockImplementation(() => {});
  for (const e of errors) logError("test", e);
  expect(JSON.stringify(out.mock.calls)).not.toContain("MARQUE");
});
it("still says what kind of error, its code and where", () => {
  const cause = Object.assign(new Error("x"), { code: "ECONNREFUSED" });
  expect(describeError(new TypeError("y", { cause }))).toMatch(/^TypeError < Error ECONNREFUSED at log\.test\.ts:\d+$/);
});
