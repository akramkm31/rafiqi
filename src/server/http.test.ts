import { afterEach, describe, expect, it, vi } from "vitest";
import { addressFrom, clientIp, readJson, TooLarge } from "./http";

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
    expect(from("::ffff:2901:203")).toBe("41.1.2.3");
  });
  it("refuses addresses that cannot be a visitor: one of our own machines, or a wrong hop", () => {
    for (const value of ["127.0.0.1", "10.0.0.1", "172.16.0.1", "192.168.1.1", "169.254.1.1", "100.64.0.1", "0.0.0.0", "255.255.255.255", "::", "::1", "fe80::1", "fe80::1%eth0", "fd00::1", "::ffff:10.0.0.1", "41.1.2.3, 10.0.0.1"]) expect(from(value), value).toBe("unknown");
    for (const value of ["172.15.0.1", "172.32.0.1", "100.128.0.1", "11.0.0.1"]) expect(from(value)).toBe(value);
  });
  it("refuses malformed entries without reading an earlier one", () => {
    for (const value of ["041.1.2.3", "0x29.1.2.3", "41.1.2.3 41.1.2.4", "41.1.2.3;", "\"41.1.2.3\"", "for=41.1.2.3", "2001:db8::1::2", "[2001:db8::1", "2001:db8::1%25eth0", "2001:db8::g", "41.1.2.3:port", "unknown", "_hidden"]) expect(from(`9.9.9.9, ${value}`), value).toBe("unknown");
  });
  it("joins repeated headers: the last line still wins", () => {
    const headers = new Headers([["x-forwarded-for", "9.9.9.9"], ["X-Forwarded-For", "41.1.2.3"]]);
    expect(addressFrom(headers)).toBe("41.1.2.3");
  });
  it("gives a visitor one key whatever they put in front", () => {
    const seen = new Set(["", "1.1.1.1, ", "junk, ", ", , ", "::1, 10.0.0.1, ", `${"9.9.9.9, ".repeat(500)}`].map((forged) => from(`${forged}2001:db8:0:1::5`)));
    expect([...seen]).toEqual(["2001:db8:0:1::/64"]);
  });
});

describe("RAFIQI_PROXY_HOPS", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("reads the entry before our other proxies, and never what the client wrote", () => {
    vi.stubEnv("RAFIQI_PROXY_HOPS", "2");
    expect(from("9.9.9.9, 41.1.2.3, 10.0.0.5")).toBe("41.1.2.3");
    expect(from("9.9.9.9, 2001:db8:0:1::7, 147.79.116.53")).toBe("2001:db8:0:1::/64");
    expect(from("41.1.2.3")).toBe("unknown"); // one proxy did not add its entry
    expect(from("41.1.2.3, junk")).toBe("unknown");
    vi.stubEnv("RAFIQI_PROXY_HOPS", "3");
    expect(from("9.9.9.9, 41.1.2.3, 10.0.0.5, 10.0.0.6")).toBe("41.1.2.3");
  });
  it("is one when it is empty", () => {
    vi.stubEnv("RAFIQI_PROXY_HOPS", "");
    expect(from("9.9.9.9, 41.1.2.3")).toBe("41.1.2.3");
  });
  it("trusts nobody when it is wrong, and says so once without any address", () => {
    vi.stubEnv("NODE_ENV", "production");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const value of ["0", "-1", "6", "1.5", "one", " 1", "true"]) {
      vi.stubEnv("RAFIQI_PROXY_HOPS", value);
      expect(from("9.9.9.9, 41.1.2.3"), value).toBe("unknown");
    }
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0])).toContain("RAFIQI_PROXY_HOPS");
    expect(String(log.mock.calls[0])).not.toMatch(/41\.1|9\.9/);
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
