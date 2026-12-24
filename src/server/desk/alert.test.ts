import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { alertTeam, flushAlerts } from "./alert";

const configure = () => {
  vi.stubEnv("TEAM_ALERT_TELEGRAM_TOKEN", "test-token");
  vi.stubEnv("TEAM_ALERT_TELEGRAM_CHAT_ID", "123");
};

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "alert-"));
  vi.stubEnv("RAFIQI_DATA_DIR", dir);
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("alertTeam", () => {
  it("does nothing when it is not configured", async () => {
    vi.stubEnv("TEAM_ALERT_TELEGRAM_TOKEN", "");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await alertTeam("new");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends only the fixed text and the inbox link", async () => {
    configure();
    const fetch = vi.fn().mockResolvedValue(new Response());
    vi.stubGlobal("fetch", fetch);
    await alertTeam("new");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      chat_id: "123",
      text: "My Rafiqi : Nouvelle demande dans la boîte de l'équipe.\nhttps://rafiqi.gosto.online/administration",
    });
  });

  it("groups what arrives next into one message, and announces it again if Telegram refused", async () => {
    configure();
    const texts: string[] = [];
    let up = true;
    vi.stubGlobal("fetch", vi.fn(async (_: string, init: { body: string }) => { texts.push(JSON.parse(init.body).text); return new Response(null, { status: up ? 200 : 500 }); }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (let i = 0; i < 40; i++) await alertTeam("new");
    expect(texts).toHaveLength(1);
    up = false;
    await flushAlerts(Date.now() + 4 * 60_000);
    up = true;
    await flushAlerts(Date.now() + 8 * 60_000);
    expect(texts).toHaveLength(3);
    expect(texts[2]).toContain("39 nouveaux messages");
  });

  it("does not throw when Telegram is down, and keeps the token out of the logs", async () => {
    configure();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("failed: https://api.telegram.org/bottest-token/")));
    await expect(alertTeam("reply")).resolves.toBeUndefined();
    expect(JSON.stringify(log.mock.calls)).not.toContain("test-token");
  });
});
