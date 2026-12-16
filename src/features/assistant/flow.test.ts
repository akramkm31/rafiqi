import { describe, expect, it } from "vitest";
import { optionsFor, SEEKING } from "@/features/assistant/data";
import { applicable, emptyProfile, initialState, nextStep, prefillFromAccount, reducer } from "@/features/assistant/flow";
import type { Account } from "@/lib/account";

const card: Account = { status: "pending", firstName: "Sam", university: "USTO-MB (Oran)", field: "Informatique", createdAt: "2026-01-01T00:00:00Z" };
const start = (s = initialState("fr"), a: Account = card) => reducer(s, { type: "START", prefill: prefillFromAccount(a, "fr") });

describe("student card prefill", () => {
  it("fills name, university, field and city, and does not ask them", () => {
    const s = start();
    expect(s.profile).toMatchObject({ name: "Sam", university: "USTO-MB (Oran)", field: "cs", city: "oran" });
    expect(s.answered).toMatchObject({ name: true, place: true });
    expect(nextStep(s)).toBe("role");
    expect(s.profile.origin).toBeUndefined();
  });

  it("asks for the city when the university name does not give it", () => {
    const s = start(undefined, { ...card, university: "Université Mouloud Mammeri" });
    expect(s.answered.place).toBeUndefined();
  });

  it("completes a chat opened before the card was scanned, without overwriting answers", () => {
    const open = reducer(initialState("fr"), { type: "START" });
    expect(nextStep(open)).toBe("name");
    const done = start(open);
    expect(nextStep(done)).toBe("role");
    expect(start(done)).toBe(done);
    const named = reducer(open, { type: "FORM_NAME", name: "Lina" });
    expect(start(named).profile.name).toBe("Lina");
  });

  it("ignores visitors", () => {
    expect(prefillFromAccount({ ...card, status: "visitor" }, "fr")).toBeUndefined();
  });
});

describe("foreign and Algerian students", () => {
  const steps = (origin: "algerian" | "foreign") => applicable({ ...emptyProfile("fr"), role: "newcomer", origin });

  it("get different questions", () => {
    expect(steps("foreign")).toEqual(expect.arrayContaining(["country", "arrival", "studyLang"]));
    expect(steps("foreign")).not.toContain("living");
    expect(steps("algerian")).toContain("living");
    expect(steps("algerian")).not.toContain("studyLang");
  });

  it("get different choices", () => {
    const ids = (origin?: string) => optionsFor(SEEKING, origin).map((o) => o.id);
    expect(ids("foreign")).toContain("residency");
    expect(ids("foreign")).not.toContain("grant");
    expect(ids("algerian")).toContain("grant");
    expect(ids("algerian")).not.toContain("darija");
    expect(ids(undefined)).not.toContain("residency");
  });
});
