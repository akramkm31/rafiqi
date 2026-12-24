import { expect, it } from "vitest";
import { cspFor } from "./csp";

it("RAF-22: production scripts need the nonce, and nothing opens the door to others", () => {
  const scripts = cspFor("abc").split("; ").find((d) => d.startsWith("script-src "))!;
  expect(scripts).toContain("'nonce-abc'");
  expect(scripts).not.toMatch(/'unsafe-inline'|'unsafe-eval'|https?:|\*/);
  expect(cspFor("abc")).toContain("object-src 'none'");
});
