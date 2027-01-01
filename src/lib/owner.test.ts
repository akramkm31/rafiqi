import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubBrowser } from "../../test/browser";

beforeEach(() => { vi.resetModules(); stubBrowser(); vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: true }))); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const load = async () => ({ ...(await import("./keep")), ...(await import("./consents")), ...(await import("./owner")), ...(await import("./account")) });
const A = { id: "id-a", matricule: "AAA1", firstName: "Lina", status: "pending" as const }, B = { id: "id-b", matricule: "BBB2", firstName: "Sami", status: "pending" as const };
const everything = () => JSON.stringify([...Object.entries(localStorage), ...Object.entries(sessionStorage)]);

/** A signs in, agrees to save but not to keep the identity here, writes something; then the browser is closed. */
async function firstStudent(k: Awaited<ReturnType<typeof load>>) {
  await k.startAs(A);
  await k.setConsent("save", true);
  k.writeKept("rafiqi.tools.v1", '{"note":"SECRET"}');
  sessionStorage.clear();
}

describe("one device, several students", () => {
  it("another student finds nothing of the first, even without a sign-out and without the identity kept", async () => {
    const k = await load();
    await firstStudent(k);
    expect(everything()).toContain("SECRET");
    await k.startAs(B);
    expect(everything()).not.toContain("SECRET");
    expect(everything()).not.toContain("id-a");
    expect(k.loadAccount()?.firstName).toBe("Sami");
    expect(k.allows("save")).toBe(false);
  });
  it("the same student signing in again keeps their data", async () => {
    const k = await load();
    await firstStudent(k);
    await k.startAs(A);
    expect(k.readKept("rafiqi.tools.v1")).toContain("SECRET");
  });
  it("data without a known owner does not go to the one who signs in, but the look of the screen stays", async () => {
    const k = await load();
    k.writeKept("rafiqi.tools.v1", '{"note":"SECRET"}');
    k.writeKept("rafiqi.film.v1", '{"look":"light","out":"SECRET"}');
    await k.startAs(B);
    expect(everything()).not.toContain("SECRET");
    expect(k.readKept("rafiqi.film.v1")).toBe('{"look":"light"}');
  });
  it("a session that ended hides the data until the same student comes back", async () => {
    const k = await load();
    await firstStudent(k);
    expect(k.checkOwner(undefined)).toBe("out");
    expect(k.readKept("rafiqi.tools.v1")).toBeNull();
    expect(k.checkOwner(undefined)).toBe("ok"); // once only: the sign-in page does not send back and forth
    await k.startAs(A);
    expect(k.readKept("rafiqi.tools.v1")).toContain("SECRET");
    expect(k.allows("save")).toBe(true);
    expect(k.checkOwner(undefined)).toBe("out");
    await k.startAs(B);
    expect(everything()).not.toContain("SECRET");
  });
  it("the dashboard starts again when the server names someone else", async () => {
    const k = await load();
    await firstStudent(k);
    expect(k.checkOwner(A)).toBe("ok");
    expect(k.checkOwner(B)).toBe("reload");
    expect(everything()).not.toContain("SECRET");
    expect(k.checkOwner(B)).toBe("ok");
  });
  it("a new account starts empty, and keeps only the answer just given", async () => {
    const k = await load();
    await firstStudent(k);
    await k.setConsent("identity", true);
    k.startNew("CCC3");
    expect(everything()).not.toContain("SECRET");
    expect([k.allows("identity"), k.allows("save")]).toEqual([true, false]);
  });
  it("a visitor who creates an account keeps what they prepared", async () => {
    const k = await load();
    k.saveAccount({ status: "visitor", createdAt: "" });
    k.writeKept("rafiqi.tools.v1", '{"note":"MINE"}');
    k.startNew("CCC3");
    expect(everything()).toContain("MINE");
  });
  it("the conversation with the assistant is never kept, and an old one is erased", async () => {
    const { loadFlow } = await import("./storage");
    sessionStorage.setItem("rafiqi.flow.v1", JSON.stringify({ started: true, messages: [{ text: "SECRET" }], past: [{ x: "SECRET" }], answered: { recap: true }, profile: { language: "fr", name: "Lina" } }));
    expect(loadFlow()?.profile.name).toBe("Lina");
    expect(everything()).not.toContain("SECRET");
  });
});
