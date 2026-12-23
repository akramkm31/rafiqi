import { describe, expect, it } from "vitest";
import { clientIp, readJson, TooLarge } from "./http";

const post = (body: string, headers: Record<string, string> = {}) => new Request("http://x.test", { method: "POST", body, headers });

describe("clientIp", () => {
  it("ignores addresses the client put in front of the proxy's own", () => {
    expect(clientIp(post("", { "x-forwarded-for": "9.9.9.9, 41.1.2.3" }))).toBe("41.1.2.3");
    expect(clientIp(post(""))).toBe("local");
  });
});

describe("readJson", () => {
  it("reads JSON, including Arabic, and gives null for anything else", async () => {
    expect(await readJson(post('{"a":"رفيقي"}'), 100)).toEqual({ a: "رفيقي" });
    expect(await readJson(post("{"), 100)).toBeNull();
  });
  it("refuses a body over the limit", async () => {
    await expect(readJson(post(JSON.stringify("x".repeat(200))), 100)).rejects.toBeInstanceOf(TooLarge);
  });
});
