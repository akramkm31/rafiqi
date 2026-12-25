# Rafiqi: the data behind the agent

Off by default. `/api/rafiqi` answers 404 until `RAFIQI_AGENT=1` and `DATABASE_URL` are set. Nothing is sent to an AI from here.

## Tables

`npm run db:migrate` adds `rafiqi_student_state`, `rafiqi_conversations`, `rafiqi_messages`, `rafiqi_actions` and `rafiqi_usage` (migration 0007). What a person wrote is encrypted with `RAFIQI_DATA_KEYS`; ids, dates and counts are not. **Migrate before starting a version that has these tables in its code on a server with a database**: erasing an account also empties them, and is refused if they are missing.

To go back:

1. Unset `RAFIQI_AGENT` and put the previous version online.
2. Save the database.
3. Run `src/server/db/rollback/0007_rafiqi.sql`. It removes the five tables, all their content, and the mark of the migration, so that it can be applied again.

## Rules

- The student is the one of the session cookie. No route, store or tool takes a student id from a request.
- `src/server/rafiqi/gateway.ts` is the only door: on, address limit, page of this site, session, card checked by the team, hourly limit.
- The rules for steps, reminders and favourites are in `src/features/student/rules.ts`, for the buttons and the server alike.
- `src/server/rafiqi/context.ts` lists, field by field, all that an AI may learn. Add a field there only on purpose, with a line in its test.
- Steps that only a foreign student has never leave the device: they would tell the origin.
- An action goes from `pending` to `executing` once. One found in `executing` after a crash must be checked before anything is done again.

## Tests with a database

`npm run test:db` with `TEST_DATABASE_URL`, on a disposable database: the tests empty the tables.
