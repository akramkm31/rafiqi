import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { config, proxy } from "./proxy";

const at = (path: string) => proxy(new NextRequest(`https://site.test${path}`));
afterEach(() => vi.unstubAllEnvs());

describe("the revision assistant on a site of its own", () => {
  it("leads every page to it and closes the rest of My Rafiqi", () => {
    vi.stubEnv("REVISION_SEULE", "1");
    for (const path of ["/", "/accueil", "/administration"]) {
      expect(at(path).status).toBe(307);
      expect(at(path).headers.get("location")).toBe("https://site.test/revision");
    }
    expect(at("/revision").status).toBe(200);
    expect(at("/api/members").status).toBe(404);
  });
  it("changes nothing on My Rafiqi", () => {
    vi.stubEnv("REVISION_SEULE", "");
    for (const path of ["/", "/accueil", "/api/members"]) expect(at(path).status).toBe(200);
  });
  it("never stands in front of the course files", () => {
    const api = new RegExp(`^${config.matcher[1].source}$`);
    for (const path of ["/api/revision/tuteur", "/api/revision/acces"]) expect(api.test(path)).toBe(false);
    for (const path of ["/api/members", "/api/revision", "/api/revision/essai", "/api/desk/admin"]) expect(api.test(path)).toBe(true);
  });
});
