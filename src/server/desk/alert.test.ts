import { afterEach, describe, expect, it, vi } from "vitest";
import { alertTeam } from "./alert";

const configure = () => {
  vi.stubEnv("TEAM_ALERT_TELEGRAM_TOKEN", "test-token");
  vi.stubEnv("TEAM_ALERT_TELEGRAM_CHAT_ID", "123");
};

afterEach(() => {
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

  it("does not throw when Telegram is down, and keeps the token out of the logs", async () => {
    configure();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("failed: https://api.telegram.org/bottest-token/")));
    await expect(alertTeam("reply")).resolves.toBeUndefined();
    expect(JSON.stringify(log.mock.calls)).not.toContain("test-token");
  });
});
