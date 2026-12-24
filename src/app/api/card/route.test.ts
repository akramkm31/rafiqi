import { afterEach, expect, it, vi } from "vitest";
import { GET } from "./route";

vi.mock("next/server", () => ({ connection: async () => {} }));
afterEach(() => vi.unstubAllEnvs());

it("says AI reading is available only when the server has a Claude API key", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  expect(await (await GET()).json()).toEqual({ available: false });
  vi.stubEnv("ANTHROPIC_API_KEY", "test-only");
  vi.stubEnv("DATABASE_URL", "");
  expect(await (await GET()).json()).toEqual({ available: false });
  vi.stubEnv("DATABASE_URL", "mysql://test-only");
  expect(await (await GET()).json()).toEqual({ available: true });
});
