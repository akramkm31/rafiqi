import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { emptyProfile } from "@/features/assistant/flow";
import { PAGE } from "@/features/hub/registry";
import { QUESTIONS, SPACE_PAGES } from "./content";
import { momentAt, question, questionsFor, readSpace, recommend, toProfile } from "./rules";

const moments = ["morning", "noon", "evening"] as const;
const ids = (...a: Parameters<typeof recommend>) => recommend(...a).map((p) => p.id);

describe("the pages proposed", () => {
  it("exist in the app, work today, and have their picture", () => {
    for (const [id, p] of Object.entries(SPACE_PAGES)) {
      expect(PAGE[id] ? !PAGE[id].soon : !!p.title, id).toBe(true);
      expect(existsSync(`public/film/img/${p.film}.webp`) && existsSync(`public/film/img/${p.film}.mp4`) && existsSync(`public/film/img/s-${p.film}.webp`), p.film).toBe(true);
    }
    for (const q of QUESTIONS) for (const o of q.options) {
      for (const id of o.pages) expect(SPACE_PAGES, `${q.id} ${o.id}`).toHaveProperty(id);
      if (o.film) expect(existsSync(`public/film/img/s-${o.film}.webp`), o.film).toBe(true);
    }
  });

  it("keep the order the student gave, for every combination of answers", () => {
    for (const who of question("who").options) {
      const many = who.id === "helper" ? "give" : "worry", list = question(many).options;
      for (const a of list) for (const b of list) for (const c of list) for (const ev of question("evening").options) for (const m of moments) {
        if (a === b || b === c || a === c) continue;
        const r = ids({ who: who.id, [many]: [a.id, b.id, c.id], evening: ev.id }, m, "oran");
        const want = [...new Set([...(m === "evening" ? [ev.pages[0]] : []), a.pages[0], b.pages[0], c.pages[0]])];
        if (r.slice(0, want.length).join() !== want.join() || new Set(r).size !== r.length) expect(r, `${who.id} ${m}`).toEqual(want);
      }
    }
  });

  it("are suggestions, and say so, when nothing was answered", () => {
    const r = recommend({}, "noon");
    expect(r.length).toBeGreaterThanOrEqual(6);
    expect(r.every((p) => p.why[0].step === "fill")).toBe(true);
  });

  it("obey what the student changed by hand", () => {
    const r = ids({ worry: ["papers"], pin: ["budget"], out: ["journey"], add: ["budget"] }, "noon");
    expect(r[0]).toBe("budget");
    expect(r).not.toContain("journey");
    for (const id of Object.keys(SPACE_PAGES)) for (const m of moments) expect(ids({ who: "abroad", worry: ["alone", "money", "moving"], evening: "out", add: [id] }, m, "oran")).toContain(id);
  });
});

describe("the questions", () => {
  it("ask a helper what they give, and a student what worries them", () => {
    expect(questionsFor({ who: "helper" }).map((q) => q.id)).toEqual(["who", "city", "give", "evening", "pace"]);
    expect(questionsFor({ who: "new" }).map((q) => q.id)).toEqual(["who", "city", "worry", "evening", "pace"]);
  });
  it("know the time of day", () => { expect([4, 5, 10, 11, 17, 18, 23].map(momentAt)).toEqual(["evening", "morning", "morning", "noon", "noon", "evening", "evening"]); });
});

describe("the profile", () => {
  const p = { ...emptyProfile("fr"), name: "Lina", city: "oran", access: ["vision"], accessPrefs: ["bigtext"] };
  it("says foreign only for someone from another country", () => {
    expect(toProfile(p, { who: "abroad", worry: ["papers", "money"] })).toMatchObject({ role: "newcomer", origin: "foreign", seeking: ["residency", "bank"], name: "Lina", city: "oran" });
    const here = toProfile(p, { who: "new", worry: ["papers"] });
    expect([here.role, here.origin, here.seeking]).toEqual(["newcomer", undefined, ["admin"]]);
    expect(toProfile({ ...p, origin: "foreign", country: "SN" }, { who: "new" })).toMatchObject({ origin: undefined, country: undefined });
    expect(toProfile({ ...p, origin: "foreign", country: "SN" }, { who: "abroad" }).country).toBe("SN");
  });
  it("makes a helper a rafiq, and keeps what was said about access", () => {
    expect(toProfile(p, { who: "helper", give: ["welcome", "time"] })).toMatchObject({ role: "rafiq", offering: ["company"], seeking: [], access: ["vision"], accessPrefs: ["bigtext"] });
  });
  it("reads only what it knows from the device", () => {
    expect(readSpace(undefined)).toBeUndefined();
    expect(readSpace({ who: "x", worry: ["papers", "nope", "papers"], pin: ["budget", "__proto__", 3], pace: "one" })).toMatchObject({ who: undefined, worry: ["papers"], pin: ["budget"], pace: "one" });
  });
});
