# Security: configuration and operations

Rules live in the code and its tests; this page is what an operator needs. Report a problem to the team privately, not in a public issue.

## Environment variables (server only)

| Variable | Needed | Effect when missing |
|---|---|---|
| `RAFIQI_ADMINS` | yes | nobody can sign in to `/administration` |
| `RAFIQI_AUDIT_KEY` | recommended | the key that signs the administration log is kept next to it |
| `RAFIQI_DATA_DIR` | no | data goes to `~/.rafiqi-data` |
| `RAFIQI_ARRIVAL_TTL_HOURS` | no | arrival requests end 24 h after the arrival day |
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
| AI | per client, per day, money, calls at once (`AI_*`) | MySQL |
| Any API route | 300 per 5 min per address | memory |
| Body | 2 kB to 40 kB by route, 64 kB chat, 6 MB card photo, 100 kB forms, 30 s to send it | – |

## Procedures

**Rotate an administrator's access, or recover a lost one.** `npm run admin:add -- IDENTIFIER ROLE` on a trusted computer, replace that person's entry in `RAFIQI_ADMINS`, restart. Their old sessions end at once. Whoever can edit the server variables can always recover access, so protect the hosting account with a second factor.

**End every administration session.** Stop the app, delete `desk-secret-v2` in the data folder, start it. For students: `student-secret` (known-device marks are lost too).

**Change `RAFIQI_AUDIT_KEY`.** Archive `desk-audit.log` and `desk-audit.head` together first: the old log can only be checked with the old key.

**A student has no password or forgot it.** Check who they are in person, then Administration > Étudiants > new code. It works once, for 14 days, and ends their old password and sessions. Students added before activation codes existed need one too. Their record is kept.

**Remove a student.** Their sessions end, and their posts, replies and reports in Mon Rafiqi are erased.

## External AI (Claude)

- A card photo is sent only with consent given for that photo; the server refuses the request without it. My Rafiqi does not store the photo.
- Messages about violence, discrimination, health or disability are refused by the server too.
- The provider deletes API inputs and outputs [within 30 days](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data), longer when its usage policy is broken or the law requires it. The consent text says so: change both together.
- Set a spend limit in the Claude Console as well.

## Airport pickup

Off in `src/features/companion/pickup.ts`, and refused by the server. A test fails if it is turned on. Before that: identity checked on both sides, contacts shared only after both agree, a meeting place in public, a way to report, and a legal review.
