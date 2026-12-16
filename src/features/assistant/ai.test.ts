import { describe, expect, it } from "vitest";
import { aiHistory, staysOnDevice, type AiFacts } from "@/features/assistant/ai";
import { initialState, nextStep, reducer } from "@/features/assistant/flow";

const none: AiFacts = {
  name: null, role: null, origin: null, country: null, arrival: null, city: null,
  university: null, field: null, seeking: [], offering: [], next: null,
};
const started = () => reducer(initialState("fr"), { type: "START" });

describe("free text read by Claude", () => {
  it("applies several facts at once and moves to the first open question", () => {
    const s = reducer(started(), {
      type: "TEXT", text: "Ibrahim, Sénégal, informatique à Oran",
      ai: { facts: { ...none, name: "Ibrahim", country: "SN", field: "cs", city: "oran" }, reply: "" },
    });
    expect(s.profile).toMatchObject({ name: "Ibrahim", country: "SN", origin: "foreign", field: "cs", city: "oran" });
    expect(nextStep(s)).toBe("role");
  });

  it("answers a question and asks the same step again", () => {
    const s = reducer(started(), { type: "TEXT", text: "c'est quoi un rafiq ?", ai: { facts: none, reply: "Un étudiant plus ancien." } });
    expect(nextStep(s)).toBe("name");
    expect(s.misses).toBe(0);
    expect(s.messages.slice(-2).map((m) => (m.from === "assistant" ? m.key : m.from))).toEqual(["a.ai", "a.hello"]);
    expect(aiHistory(s.messages)).toEqual([{ student: "c'est quoi un rafiq ?", assistant: "Un étudiant plus ancien." }]);
  });

  it("does not overwrite an earlier answer", () => {
    const first = reducer(started(), { type: "TEXT", text: "Amina", ai: { facts: { ...none, name: "Amina" }, reply: "" } });
    const s = reducer(first, { type: "TEXT", text: "Sara", ai: { facts: { ...none, name: "Sara" }, reply: "" } });
    expect(s.profile.name).toBe("Amina");
  });

  it("keeps access and discrimination messages on the device", () => {
    expect(staysOnDevice("access", "je suis malvoyant")).toBe(true);
    expect(staysOnDevice("name", "je veux signaler du racisme")).toBe(true);
    expect(staysOnDevice("place", "Oran")).toBe(false);
  });
});
