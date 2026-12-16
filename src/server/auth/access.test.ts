import { describe, expect, it } from "vitest";
import { decide, type Viewer } from "./access";

const viewer = (over: Partial<Viewer> = {}): Viewer => ({ id: "u", status: "verified", roles: [], secondFactor: false, ...over });

describe("decide", () => {
  it("sends visitors to login at every level", () => {
    for (const level of ["signed_in", "verified", "companion", { admin: ["editor"] }] as const) expect(decide(null, level)).toBe("login");
  });
  it("keeps unverified, pending and refused accounts out of verified features", () => {
    for (const status of ["unverified", "pending", "refused"] as const) {
      expect(decide(viewer({ status }), "signed_in")).toBe("ok");
      expect(decide(viewer({ status }), "verified")).toBe("verify");
      expect(decide(viewer({ status, roles: ["companion"] }), "companion")).toBe("verify");
    }
  });
  it("needs the companion role", () => {
    expect(decide(viewer(), "companion")).toBe("forbidden");
    expect(decide(viewer({ roles: ["companion"] }), "companion")).toBe("ok");
  });
  it("needs both the role and the second factor for the back-office", () => {
    const level = { admin: ["editor"] } as const;
    expect(decide(viewer({ roles: ["editor"] }), level)).toBe("forbidden");
    expect(decide(viewer({ roles: ["support"], secondFactor: true }), level)).toBe("forbidden");
    expect(decide(viewer({ roles: ["editor"], secondFactor: true }), level)).toBe("ok");
    expect(decide(viewer({ roles: ["super"], secondFactor: true }), level)).toBe("ok");
  });
});
