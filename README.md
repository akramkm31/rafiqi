# Rafiqi web app

Specs: `../docs/specs/` (start with `00-foundations.md`). Read `AGENTS.md` before writing Next.js code.

## Run
```
npm install
npm run dev
```

## Assistant (Claude API)
The welcome chat (`/bienvenue`) sends free-text messages to Claude, which picks out the facts and answers questions. The flow engine still decides which question comes next. Set `ANTHROPIC_API_KEY` in `.env.local` (and on the host). Without it, or if the call fails, the chat uses the local parser and the server logs why.

- Accessibility answers and discrimination reports are never sent.
- Quotas and budget are kept in MySQL, shared by every instance: `npm run db:migrate` creates `ai_counters` and `ai_calls`. Without `DATABASE_URL`, or if the database is down, Claude is not called and the chat uses the local parser. Settings are the `AI_*` variables in `.env.example`.
- The worst cost of a call is reserved before it is made, then replaced by the real one. Past the daily or monthly budget the chat answers without external AI. Alerts at 70, 90 and 100 % go to the server log and, if `TEAM_ALERT_TELEGRAM_*` are set, to Telegram.
- Spending: `SELECT DATE(created_at), kind, COUNT(*), SUM(input_tokens), SUM(output_tokens), SUM(COALESCE(cost_micro_usd, reserved_micro_usd))/1e6 AS usd FROM ai_calls GROUP BY 1, 2;` Prices are in `src/server/assistant/budget.ts`. Also set a spend limit in the Claude Console: it is the only limit that holds if the code or the price table is wrong.
- Tests against a disposable database: set `TEST_DATABASE_URL`, then `npm run test:db`.
- Law 18-07: what students type leaves Algeria. Include this in the legal check before real students use it.

## Database (needed for the external AI and the `/equipe` inbox)
```
cp .env.example .env.local
docker compose up -d
npm run db:migrate
```
After changing `src/server/db/schema/`, run `npm run db:generate` and commit the new migration.
Before the first deploy, run `SELECT VERSION();` on the Hostinger database and use the same engine in `compose.yaml`.

The first migration sets the database to utf8mb4, so Arabic is stored correctly even where the server default is latin1. The database user needs the ALTER right.
Tested on MariaDB 11.4.14 (2026-12-16).

## Team inbox
Help requests, obstacle reports and confidential reports are stored in the database. Students send them without an account; the device keeps a random token that lets it read the replies.

```
npm run team:add -- IMAD01 "First" "Last" super
```
The command prints a personal code and an authenticator key once. Add the key to an authenticator app, then sign in at `/equipe/connexion`. Team sessions last 8 hours.

- Roles: `support` and `editor` see help and obstacles (not harassment), `moderator` also sees confidential reports, `super` sees everything.
- Every read, reply and closing is written to `audit_log`.
- There is no e-mail or push alert yet: someone has to open the inbox. The SOS screen only offers calls, an SMS to a trusted person and the card to show: it alerts nobody on the team.
- Airport pickup is off (`src/features/companion/pickup.ts`) until people on both sides are verified.

## Administration (`/administration`)
One account per person, personal code plus authenticator code. No database needed.

```
npm run admin:add -- amel super_admin
```
Put the printed entry in the server variable `RAFIQI_ADMINS` (a JSON list), then redeploy or restart. Without a valid value nobody can sign in. To remove a person or renew their code, change the list: their sessions end. Sessions last 12 hours.

Every account needs a `role`; without a known one it cannot sign in. To give a role to an existing account, add `"role":"super_admin"` (or `moderator`, `support`) to its entry. Changing a role ends the account's sessions.

| Permission | super_admin | moderator | support |
| --- | --- | --- | --- |
| Ordinary requests | yes | yes | yes |
| Confidential reports (harassment, discrimination, health, safety) | yes | yes | no |
| Mon Rafiqi moderation (hide, keep) | yes | yes | no |
| Students, announcements, partner offers | yes | no | no |
| Permanent deletion, administration log | yes | no | no |

Accounts are managed only on the server (`RAFIQI_ADMINS`). The rules are in `src/server/desk/permissions.ts`; `/equipe` applies the same confidentiality rule.

The log (`desk-audit.log` in the data folder) is signed line by line, and the "Journal" tab says if it was altered. Optionally set `RAFIQI_AUDIT_KEY` (long random value, set once) so the signing key is not stored next to the log. Its newest signature is also kept in `desk-audit.head`, so cutting the end of the log is detected. Variables, limits and procedures: `docs/SECURITY.md`.

## Database tests
Use an empty, disposable database (it wipes the login attempts table), never staging or production.
```
TEST_DATABASE_URL="mysql://user:password@127.0.0.1:3306/rafiqi_test" npm run test:db
```
In PowerShell set `$env:TEST_DATABASE_URL` first.

## Checks
```
npm run typecheck
npm run lint
npm test
npm run build
```

## Layout
- `src/app/` routes only, grouped by shell: `(public)`, `(auth)`, `(student)`, `(admin)`
- `src/features/<name>/` screens, actions and rules of one feature
- `src/components/` shared UI, `src/i18n/` texts
- `src/server/` database, sessions, guard, audit

Protected page or action: start with `await requireAccess(level)` from `@/server/guard`.

## Not done yet
- The existing screens still use browser storage and demo data. Students sign in through `/api/members` (number and password, after activation).
- `/admin` is still the browser-only demo. The real team inbox is `/equipe` (above).
- Tables for later modules are added together with their module.

## Map data
Places of 35 university cities are saved in `src/features/map/snapshot/` (OpenStreetMap, ODbL licence),
so the map answers at once. Refresh them every few months with `node scripts/fetch-places.mjs --force`.
Copies older than a day are updated in the background; other areas are read live from public Overpass servers.
