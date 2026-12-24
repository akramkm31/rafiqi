import { expect, it } from "vitest";
import { acceptablePassword } from "./credentials";

const ok = (p: string) => acceptablePassword(p, "UNIV20241234", "2004-05-06");

it("refuses short, common and predictable passwords", () => {
  for (const p of ["short", "aaaaaaaaaaaa", "Password123!", "motdepasse2026", "Azertyuiop1", "Bismillah2026", "MyRafiqi2026", "1234567890", "9876543210", "univ20241234", "UNIV20241234!!", "06052004aa", "2004-05-06-ab"]) expect(ok(p), p).toBe(false);
});

it("accepts long phrases in any script, without composition rules", () => {
  for (const p of ["correct horse battery", "le tramway de minuit", "قطار الليل إلى وهران", "zx81-kiwi-lune", "password du tramway bleu"]) expect(ok(p), p).toBe(true);
});
