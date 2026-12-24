/* Creates one administration account and prints its setup once. Run on a trusted machine:
     npm run admin:add -- IDENTIFIER ROLE
   Nothing is written to disk. Only the hash of the personal code goes to the server. */
import { randomBytes, randomInt, scrypt } from "node:crypto";

const [id, role] = process.argv.slice(2);
const ROLES = ["super_admin", "moderator", "support"];
if (!/^[a-z0-9_-]{3,40}$/.test(id ?? "") || !ROLES.includes(role)) {
  console.error(`Usage: npm run admin:add -- IDENTIFIER ${ROLES.join("|")}   (identifier: 3 to 40 characters: a-z, 0-9, _ or -)`);
  process.exit(1);
}

// Same alphabet and hash format as src/server/auth/codes.ts.
const pick = (alphabet, n) => Array.from({ length: n }, () => alphabet[randomInt(alphabet.length)]).join("");
const code = pick("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 20);
const salt = randomBytes(16);
const key = await new Promise((ok, no) => scrypt(code, salt, 32, (e, k) => (e ? no(e) : ok(k))));
const totp = pick("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", 32);
const account = { id, role, password: `${salt.toString("hex")}:${key.toString("hex")}`, totp };

console.log(`
Shown once. Give these to the person, then close this window.
  Identifier    : ${id}
  Role          : ${role}
  Personal code : ${code.match(/.{5}/g).join("-")}
  Authenticator : ${totp}
  (or)          : otpauth://totp/My%20Rafiqi:${id}?secret=${totp}&issuer=My%20Rafiqi

Server variable RAFIQI_ADMINS is a list of accounts. Add this entry to it (comma between entries):
${JSON.stringify(account)}

With this account only:
RAFIQI_ADMINS=[${JSON.stringify(account)}]
`);
