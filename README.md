# Rafiqi web app

Specs: `../docs/specs/` (start with `00-foundations.md`). Read `AGENTS.md` before writing Next.js code.

## Run
```
npm install
npm run dev
```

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
- The back-office guard requires a second factor, which is not built, so no one can pass it yet.
- Tables for later modules are added together with their module.
