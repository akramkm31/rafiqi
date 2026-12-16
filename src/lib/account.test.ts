import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_KEY, loadAccount, saveAccount, type Account } from "./account";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
};

const old = { status: "pending", lastName: "TEST", birthPlace: "Oran", createdAt: "2026-01-01" };

beforeEach(() => {
  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", memory());
  vi.stubGlobal("sessionStorage", memory());
});
afterEach(() => vi.unstubAllGlobals());

describe("place of birth", () => {
  it("is never saved", () => {
    saveAccount(old as Account);
    expect(localStorage.getItem(ACCOUNT_KEY)).not.toContain("birthPlace");
  });
  it("is erased from an account saved before", () => {
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(old));
    expect(loadAccount()).toEqual({ status: "pending", lastName: "TEST", createdAt: "2026-01-01" });
    expect(localStorage.getItem(ACCOUNT_KEY)).not.toContain("birthPlace");
  });
});
