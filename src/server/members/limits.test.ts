import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { releaseAdminTry, takeAdminTry } from "./limits";

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "rafiqi-limits-"));
  vi.stubEnv("RAFIQI_DATA_DIR", dir);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});

const passed = async (tries: Promise<boolean>[]) => (await Promise.all(tries)).filter(Boolean).length;

describe("administration sign-in limits", () => {
  it("counts parallel tries one by one", async () => {
    expect(await passed(Array.from({ length: 25 }, () => takeAdminTry("41.1.2.3", "amina")))).toBe(10);
  }, 20_000);
  it("does not block another address, until the account itself has had too many", async () => {
    for (const address of ["41.0.0.1", "41.0.0.2", "41.0.0.3"]) expect(await passed(Array.from({ length: 10 }, () => takeAdminTry(address, "amina")))).toBe(10);
    expect(await takeAdminTry("41.0.0.4", "amina")).toBe(false);
    expect(await takeAdminTry("41.0.0.4", "karim")).toBe(true);
  }, 20_000);
  it("gives a try back after a success", async () => {
    for (let i = 0; i < 12; i++) {
      expect(await takeAdminTry("41.1.2.3", "amina")).toBe(true);
      await releaseAdminTry("41.1.2.3", "amina");
    }
  }, 20_000);
});
