import { afterEach, beforeEach, expect, it, vi } from "vitest";
const coach = vi.hoisted(() => vi.fn(async () => "Qu'est-ce qu'une matrice ?"));
const outline = vi.hoisted(() => vi.fn(async () => ({ module: "Algèbre", notions: [{ name: "matrices", priority: 1 }] })));
const transcribe = vi.hoisted(() => vi.fn(async () => "douze moins deux"));
vi.mock("@/server/revision/chat", () => ({ reply: coach, outline, transcribe }));
const voice = vi.hoisted(() => vi.fn(async () => "UklGRg=="));
vi.mock("@/server/revision/gemini", () => ({ voice, DEFAULT_MODEL: "m", DEFAULT_VOICE_MODEL: "v" }));
const { GET, POST } = await import("./route");

const docs = [{ kind: "course", data: "JVBERi0xLjQ=" }];
const send = async (over: object = {}, host = "localhost:3101") => {
  const res = await POST(new Request("http://localhost:3101/api/revision/essai", { method: "POST", headers: { host, "sec-fetch-site": "same-origin" }, body: JSON.stringify({ mode: "chat", lang: "fr", docs, messages: [{ role: "student", text: "Pose-moi une question" }], ...over }) }));
  return { status: res.status, body: (await res.json()) as { answer?: string; module?: string; notions?: object[]; heard?: string; sound?: string; stop?: { kind: string }; error?: string } };
};
beforeEach(() => { coach.mockClear(); outline.mockClear(); vi.stubEnv("NODE_ENV", "development"); vi.stubEnv("REVISION_ESSAI", "1"); vi.stubEnv("GEMINI_API_KEY", "KEY"); });
afterEach(() => vi.unstubAllEnvs());

it("chats and lists notions on a developer's computer", async () => {
  expect((await send()).body.answer).toContain("matrice");
  const found = (await send({ mode: "notions", messages: undefined })).body;
  expect(found).toMatchObject({ module: "Algèbre", notions: [{ name: "matrices" }] });
  await send({ module: "Algèbre" });
  expect(coach.mock.lastCall).toContain("Algèbre");
});

it.each(["je n'ai pas compris", "explique encore une fois", "je pense que c'est un tableau de nombres", "donne-moi la solution", "السؤال التالي من فضلك", "I don't know, give me a hint"])(
  "lets an ordinary study message through: %s", async (text) => {
    expect((await send({ messages: [{ role: "student", text }] })).body.answer).toBeDefined();
  });

it.each([["danger", "je veux mourir"], ["distress", "je me sens seul"]])("keeps a %s message here, also earlier in the conversation", async (kind, text) => {
  const r = await send({ messages: [{ role: "student", text }, { role: "coach", text: "ok" }, { role: "student", text: "question suivante" }] });
  expect(r.body.stop?.kind).toBe(kind);
  expect(coach).not.toHaveBeenCalled();
});

it("writes down a spoken answer without sending it to the chat", async () => {
  expect((await send({ mode: "voice", docs: [], messages: undefined, audio: "UklGRiQAAAA=" })).body.heard).toBe("douze moins deux");
  expect((await send({ mode: "voice", docs: [], audio: "aGVsbG8=" })).status).toBe(400);
  expect((await send({ docs: [] })).status).toBe(400);
  expect(coach).not.toHaveBeenCalled();
});

it("teaches in the chosen language and reads a message aloud", async () => {
  await send({ teach: "ar" });
  expect(coach.mock.lastCall).toContain("ar");
  expect((await send({ mode: "speak", docs: [], messages: undefined, text: "مرحبا" })).body.sound).toBe("UklGRg==");
  expect((await send({ mode: "speak", docs: [] })).status).toBe(400);
});

it("takes PDF files only, and says when Google is busy", async () => {
  expect((await send({ docs: [{ kind: "course", data: "aGVsbG8=" }] })).status).toBe(400);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  coach.mockRejectedValueOnce(new Error("Gemini 503: high demand"));
  expect((await send()).body.error).toBe("busy");
  log.mockRestore();
});

it.each([["NODE_ENV", "production"], ["REVISION_ESSAI", ""], ["GEMINI_API_KEY", ""]])("is closed with %s=%s", async (name, value) => {
  vi.stubEnv(name, value);
  expect((await send()).status).toBe(404);
  expect((await GET(new Request("http://localhost:3101/x", { headers: { host: "localhost:3101" } }))).status).toBe(404);
  expect(coach).not.toHaveBeenCalled();
});

it("is closed to another device on the network", async () => {
  expect((await send({}, "192.168.1.5:3101")).status).toBe(404);
});
