import { describe, expect, it } from "vitest";
import { clientIp, readJson, TooLarge } from "./http";

const post = (body: string, headers: Record<string, string> = {}) => new Request("http://x.test", { method: "POST", body, headers });

const from = (value: string) => clientIp(post("", { "x-forwarded-for": value }));

describe("clientIp", () => {
  it("ignores addresses the client put in front of the proxy's own", () => {
    expect(clientIp(post("", { "x-forwarded-for": "9.9.9.9, 41.1.2.3" }))).toBe("41.1.2.3");
  });
  it("reads no other header", () => {
    expect(clientIp(post("", { "x-real-ip": "9.9.9.9", "true-client-ip": "9.9.9.9", "cf-connecting-ip": "9.9.9.9", forwarded: "for=9.9.9.9" }))).toBe("unknown");
  });
  it("gives one unknown key for a missing or malformed address, never an earlier entry", () => {
    for (const value of ["", "junk", "9.9.9.9, junk", "9.9.9.9,", "999.1.1.1", "1.2.3", "a".repeat(5000)]) expect(from(value)).toBe("unknown");
    expect(clientIp(post(""))).toBe("unknown");
  });
  it("normalizes IPv4 and IPv6", () => {
    expect(from("41.1.2.3:5050")).toBe("41.1.2.3");
    expect(from("::ffff:41.1.2.3")).toBe("41.1.2.3");
    expect(from("2001:DB8:0:1::1")).toBe("2001:db8:0:1::/64");
    expect(from("[2001:db8:0000:0001:ffff:ffff:ffff:ffff]:443")).toBe("2001:db8:0:1::/64");
    expect(from("2001:db8:0:2::1")).not.toBe(from("2001:db8:0:1::1"));
    expect(from("::1")).toBe("0:0:0:0::/64");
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
