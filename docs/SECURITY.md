# Security: configuration and operations

Rules live in the code and its tests; this page is what an operator needs. Report a problem to the team privately, not in a public issue.

## Environment variables (server only)

| Variable | Needed | Effect when missing |
|---|---|---|
| `RAFIQI_ADMINS` | yes | nobody can sign in to `/administration` |
| `RAFIQI_AUDIT_KEY` | recommended | the key that signs the administration log is kept next to it |
| `RAFIQI_DATA_DIR` | no | data goes to `~/.rafiqi-data` |
| `RAFIQI_ARRIVAL_TTL_HOURS` | no | arrival requests end 24 h after the arrival day |
| `RAFIQI_DATA_KEYS` | **yes** | in production nothing is stored in clear: requests, sign-in (students and `/administration`) answer an error and the server log says `storage: closed`. Public pages still open |
| `RAFIQI_TOTP_KEYS` | for `/equipe` | nobody can sign in to `/equipe` |
| `RAFIQI_STORE` | no | data in files; `mysql` moves it to `DATABASE_URL` |
| `RAFIQI_DATA_MAX_MB` | no | 500 MB for the data folder |
| `RAFIQI_DATA_PLAINTEXT` | never | ignored in production; in development `rollback` rewrites the data in clear |
| `RAFIQI_SOS` | no | no SOS alert is offered (`docs/sos.md`) |
| `RAFIQI_CSP` | no | `report` makes the script policy report without blocking |
| `DATABASE_URL` | for the external AI and `/equipe` | the AI is never called, the app answers locally |
| `ANTHROPIC_API_KEY` | for the external AI | same |
| `AI_*` | no | the defaults in `.env.example` |
| `TEAM_ALERT_TELEGRAM_*` | no | no alert is sent |

Hostinger replaces the whole set of variables on each change: always send all of them.

## Hosting assumptions

- The app sits behind one proxy layer that appends the visitor's address as the **last** entry of `X-Forwarded-For`. Only that entry is read (`src/server/http.ts`). An unusable value puts everyone in one shared, stricter allowance.
- The host stops an idle process after 5 minutes and may run several at once. Anything that must hold is therefore on disk under a lock, or in MySQL. In-memory counters only soften floods.
- The data folder must be on one disk shared by all processes, readable by the app's user only, and backed up.

After any change of host, CDN or proxy, check the client address again:
1. `npm run check:address -- https://SITE [ORIGIN_IP]`: every line must say `ok`. It sends forged headers through each CDN address (and straight to the origin) and compares what the app sees with this computer's public address.
2. Open `/api/client-address` on a phone using mobile data: it must show another address. Limits are counted per address, so two addresses are two counters.

If it fails, correct `TRUSTED_PROXY_HOPS` in `src/server/http.ts` before anything else: every limit per address depends on it.

## Limits

| What | Limit | Kept in |
|---|---|---|
| Student sign-in and activation | 8 per 15 min and 24 per day per student number (or per known device), 30 per 15 min per address | disk |
| Administration sign-in | 10 per 15 min per address, 30 per account | disk |
| Messages to the team / withdrawing a post | 30 / 20 per 15 min per address | disk |
| Friendship requests | see `src/server/friends/limits.ts` | disk |
| Stored requests | per student or address, by kind, per day and per 30 days (`src/server/storage/quota.ts`); urgent reports are counted apart | disk |
| Storage | ordinary requests stop at 95 % of the space, urgent reports go on | disk |
| Telegram | one message every 3 min, then every 15 after 20 in a day; several requests in one message | disk |
| Map search | 60 per 5 min per student, 200 per address; new areas 20 / 60 per hour, 300 for everyone | disk |
| Map servers | 6 requests at once, 20 s each, 4 MB; a server that failed 3 times rests 1 min; 300 saved areas or 40 MB, 30 days | memory, disk |
| AI | per client, per day, money, calls at once (`AI_*`) | MySQL |
| Any API route | 300 per 5 min per address | memory |
| Body | 2 kB to 40 kB by route, 64 kB chat, 6 MB card photo, 100 kB forms, 30 s to send it | – |

## Procedures

**Rotate an administrator's access, or recover a lost one.** `npm run admin:add -- IDENTIFIER ROLE` on a trusted computer, replace that person's entry in `RAFIQI_ADMINS`, restart. Their old sessions end at once. Whoever can edit the server variables can always recover access, so protect the hosting account with a second factor.

**End every administration session.** Stop the app, delete `desk-secret-v2` in the data folder, start it. For students: `student-secret` (known-device marks are lost too).

**Change `RAFIQI_AUDIT_KEY`.** Archive `desk-audit.log` and `desk-audit.head` together first: the old log can only be checked with the old key.

**A student has no password or forgot it.** Check who they are in person, then Administration > Étudiants > new code. It works once, for 14 days, and ends their old password and sessions. Students added before activation codes existed need one too. Their record is kept.

**Remove a student.** Their sessions end, and their posts, replies and reports in Mon Rafiqi are erased.

**Set the encryption keys (first time).** `npm run keys:new` on a trusted computer prints both. Put them in the server variables and in a password manager, never in a file next to the data or in a chat. **Without the key the data cannot be read again, by anyone.** The next start encrypts what exists. Check Administration > État, then delete older plain copies and backups.

**Rotate the data key.** New key first, old one after a comma: `new:…,old:…`. Restart: everything is rewritten within the hour. Then remove the old key. Backups made before need the old key: keep it in the password manager as long as they exist.

**Go back to an older version.** Only to one that reads encrypted data (commit a43814d or later): deploy it, change nothing else. This version refuses to write the data in clear in production, so an earlier one cannot be used on the same data.

**Move to MySQL.** `npm run db:migrate`, set `RAFIQI_STORE=mysql`, restart. The files are imported once, in a transaction. Then never remove the variable: the app refuses to start again from empty files.

**Authenticator secrets of `/equipe`.** Those stored before encryption may have been read in a copy of the database: `npm run totp:renew` gives every account a new one, printed once. Those of `/administration` are in `RAFIQI_ADMINS`, not in the database: they are as safe as the hosting account.

**Script policy (CSP).** To test a change of host or a new outside service: `RAFIQI_CSP=report`, use the app with the browser console open, add what is really needed to `src/lib/csp.ts`, then remove the variable. HSTS covers `rafiqi.gosto.online` and every name under it, not `gosto.online` or its other sites. Browsers remember it for a year: give any new name under it a certificate before using it.

## Consents

Six, each off until a yes: keeping data on the device, identity, disability, health, location, AI (`src/lib/consents.ts`). The device obeys at once; the server checks identity, health, location and AI again on each request, so a direct call is refused. Proof kept: the answer, its date and the version of the text. Changing the texts in `src/features/consent/texts.ts` means changing `POLICY_VERSION`, and everyone is asked again.

A verified status exists only on the server (Administration > Étudiants) and each change is in the log.

## External AI (Claude)

- A chat message leaves only if the student agreed **and** every word of it is on a list of ordinary words (`src/features/assistant/allowed.ts`). In doubt it is answered on the device. No earlier message is sent along. The server repeats the check.

- A card photo is sent only with consent given for that photo; the server refuses the request without it. My Rafiqi does not store the photo.
- Messages about violence, discrimination, health or disability are refused by the server too.
- The provider deletes API inputs and outputs [within 30 days](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data), longer when its usage policy is broken or the law requires it. The consent text says so: change both together.
- Set a spend limit in the Claude Console as well.

## Airport pickup

Off in `src/features/companion/pickup.ts`, and refused by the server. A test fails if it is turned on. Before that: identity checked on both sides, contacts shared only after both agree, a meeting place in public, a way to report, and a legal review.
