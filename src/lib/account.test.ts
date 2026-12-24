import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { stubBrowser } from "../../test/browser";

const old = { status: "pending", lastName: "TEST", birthPlace: "Oran", createdAt: "2026-01-01" };
beforeEach(() => { vi.resetModules(); stubBrowser(); });
afterEach(() => vi.unstubAllGlobals());

it("place of birth is never saved, and is dropped from an account saved before", async () => {
  const { ACCOUNT_KEY, loadAccount, saveAccount } = await import("./account");
  saveAccount(old as never);
  expect(sessionStorage.getItem(ACCOUNT_KEY)).not.toContain("birthPlace");
  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(old));
  sessionStorage.removeItem(ACCOUNT_KEY);
  expect(loadAccount()).not.toHaveProperty("birthPlace");
});

it("RAF-23: a status written by hand in the storage gives nothing", async () => {
  const { ACCOUNT_KEY, loadAccount } = await import("./account");
  for (const forged of [{ status: "verified" }, { status: "verified", verifiedAt: "2026-01-01", role: "admin" }]) {
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify({ ...old, ...forged }));
    sessionStorage.removeItem(ACCOUNT_KEY);
    const account = loadAccount();
    expect(account?.status).not.toBe("verified");
    expect(account).not.toHaveProperty("verifiedAt");
  }
});
