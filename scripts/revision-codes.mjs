/* Prints the access codes of the revision assistant (/revision). Run on a trusted computer:
     npm run revision:codes            a new key and its 30 codes
     REVISION_CODE_KEY=... npm run revision:codes -- 50      the codes of an existing key
   Nothing is written to disk. Same formula as src/server/revision/access.ts (access.test.ts checks it). */
import { createHmac, randomBytes } from "node:crypto";

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const count = Number(process.argv[2] ?? 30);
const given = process.env.REVISION_CODE_KEY?.trim();
if (!Number.isInteger(count) || count < 1 || count > 999) throw new Error("The number of codes goes from 1 to 999.");
if (given && given.length < 32) throw new Error("REVISION_CODE_KEY is too short: 32 characters at least.");
const key = given || randomBytes(32).toString("hex");
const code = (n) => {
  const bits = [...createHmac("sha256", key).update(`revision-code:v1:${n}`).digest().subarray(0, 10)].map((b) => ALPHABET[b & 31]).join("");
  return `${String(n).padStart(3, "0")}-${bits.slice(0, 5)}-${bits.slice(5)}`;
};
if (!given) console.log(`Server variables (keep the key in a password manager, never in the code or a chat):\n\nREVISION_CODE_KEY=${key}\nREVISION_CODES=${count}\n`);
console.log("One code per student:\n");
for (let n = 1; n <= count; n++) console.log(code(n));
console.log("\nTo turn codes off: REVISION_CODES_OFF=4,12 (their numbers), then restart. A new key turns them all off.");
