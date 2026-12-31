/** A title as documents give it, without the year or semester after it: "Analyse 1 - L1" is the module "Analyse 1". */
export const bareTitle = (title: string) => title.trim().replace(/[\s,(–—-]+(L[1-3]|M[12]|S[1-6]|semestre \d)\b.*$/i, "") || title.trim();

/** "Analyse  1", "analyse 1" and "ANALYSE 1" are one name. */
export const sameName = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Kept in one piece, left to right, inside an Arabic sentence: without it "68 h 40" reads "40 h 68". */
export const ltr = (s: string) => `\u2066${s}\u2069`;
/** A length of time, from minutes: "2 h", "1 h 30". */
export const hours = (min: number) => ltr(min % 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}` : `${min / 60} h`);
