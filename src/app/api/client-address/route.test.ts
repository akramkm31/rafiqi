import { expect, it } from "vitest";
import { GET } from "./route";

const ask = (forwarded?: string, more: Record<string, string> = {}) =>
  GET(new Request("http://x.test/api/client-address", { headers: { ...(forwarded ? { "x-forwarded-for": forwarded } : {}), ...more } }));

it("shows the proxy's address only, never what the client wrote", async () => {
  const response = await ask("198.51.100.9, 41.1.2.3", { "x-real-ip": "198.51.100.8" });
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ address: "41.1.2.3" });
  expect(await (await ask()).json()).toEqual({ address: "unknown" });
});

it("limits each address on its own, whatever is forged", async () => {
  for (let i = 0; i < 300; i++) expect((await ask(`198.51.100.${i % 250}, 41.9.9.9`)).status).toBe(200);
  expect((await ask("203.0.113.1, 41.9.9.9")).status).toBe(429);
  expect((await ask("41.9.9.10")).status).toBe(200);
});
