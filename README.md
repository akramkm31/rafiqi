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
- Limits (40 messages per 5 minutes per address, 2000 per day) are in `src/server/assistant/rateLimit.ts`. Also set a spend limit in the Claude Console.
- Law 18-07: what students type leaves Algeria. Include this in the legal check before real students use it.

## Database (needed for login and protected pages)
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
npm run admin:add -- amel
```
Put the printed entry in the server variable `RAFIQI_ADMINS` (a JSON list), then redeploy or restart. Without a valid value nobody can sign in. To remove a person or renew their code, change the list: their sessions end. Sessions last 12 hours.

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
- The existing screens still use browser storage and demo data. The login screen is not connected to the `login` action (page AUTH-07).
- `/admin` is still the browser-only demo. The real team inbox is `/equipe` (above).
- Tables for later modules are added together with their module.

## Map data
Places of 35 university cities are saved in `src/features/map/snapshot/` (OpenStreetMap, ODbL licence),
so the map answers at once. Refresh them every few months with `node scripts/fetch-places.mjs --force`.
Copies older than a day are updated in the background; other areas are read live from public Overpass servers.
