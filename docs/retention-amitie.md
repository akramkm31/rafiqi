# Mon Rafiqi requests: what is kept, for how long, who reads it

File: `amitie.json` in the server data folder (`RAFIQI_DATA_DIR`, default `~/.rafiqi-data`).

| Data | Who reads it | Erased |
|---|---|---|
| Number of requests | anyone | — |
| Pseudonym, city, skills, languages, free text | signed-in students, after the author's consent; administration | with the request |
| Arrival date (pickup only) | administration | with the request |
| Replies: first name, WhatsApp, message | the author (secret token) | with the request |
| Author and reporter member ids | server only | with the request |
| Real name, country, university | not collected | erased from old posts |

- Arrival request: ends 24 h after the arrival day (`RAFIQI_ARRIVAL_TTL_HOURS`).
- Friendship request: ends after 180 days.
- The author can delete at any time.
- Cleanup runs at server start, every hour (`src/instrumentation.ts`) and on every read or change.
- Posts made before consent was asked stay hidden until their author agrees.
- Read limits: 60 lists per student per hour; 120 counts per address per hour.

## Deploying the migration

The first run after deployment erases the name, country and university of existing posts. This cannot be undone.
