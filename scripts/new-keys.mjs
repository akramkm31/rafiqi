/* Prints new encryption keys. Run on a trusted computer:  npm run keys:new
   Nothing is written to disk. Keep a copy in a password manager: without its key, the data cannot be read again. */
import { randomBytes } from "node:crypto";

const id = `k${new Date().toISOString().slice(0, 10).replaceAll("-", "")}`;
const key = () => `${id}:${randomBytes(32).toString("base64")}`;
console.log(`
Server variables (set both, and keep a copy in a password manager, never next to a backup of the data):

RAFIQI_DATA_KEYS=${key()}
RAFIQI_TOTP_KEYS=${key()}

To rotate: put the new entry first and keep the old one after a comma ("new:...,old:...").
Everything is rewritten with the new key within the hour after a restart; the old entry can then go.
Keep it in the password manager as long as older backups exist.
`);
