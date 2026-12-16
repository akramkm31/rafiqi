import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, codeAt, matchStep } from "./totp";

// RFC 6238 appendix B, SHA-1 secret "12345678901234567890", cut to 6 digits.
const secret = base32Encode(Buffer.from("12345678901234567890"));

describe("authenticator codes", () => {
  it("matches the published test values", () => {
    expect(codeAt(secret, Math.floor(59 / 30))).toBe("287082");
    expect(codeAt(secret, Math.floor(1111111109 / 30))).toBe("081804");
    expect(codeAt(secret, Math.floor(2000000000 / 30))).toBe("279037");
    expect(base32Decode(secret).toString()).toBe("12345678901234567890");
  });

  it("accepts one step of drift, and each code once", () => {
    const now = 1111111109 * 1000, step = Math.floor(1111111109 / 30);
    expect(matchStep(secret, "081804", null, now)).toBe(step);
    expect(matchStep(secret, "081804", null, now + 30_000)).toBe(step);
    expect(matchStep(secret, "081804", null, now + 90_000)).toBeUndefined();
    expect(matchStep(secret, "081804", step, now)).toBeUndefined();
    expect(matchStep(secret, "81804", null, now)).toBeUndefined();
  });
});
