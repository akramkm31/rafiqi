# What is kept, for how long, how it is erased

Durations are in the code (`RETENTION` in `src/server/desk/store.ts`, `src/server/friends/store.ts`, `src/lib/keep.ts`, `src/server/sos/store.ts`). They are the team's proposal: a lawyer must confirm them (law 18-07) before a wide opening.

## On the server

| Data | Who reads it | Erased |
|---|---|---|
| Help request | the team by role; the sender, with their token or their account | name, contact and link to the student 90 days after it is closed; all of it after 180 days |
| Request left open | same | after 365 days without a message |
| Confidential or safety report | moderators | 730 days after it is closed; never while open |
| Friendship post and its replies | signed-in students, after the author's consent | after 180 days |
| Arrival post (feature off) | administration | 24 h after the arrival day |
| Student account and consent record | super administrators; the student | when the student or the team erases it |
| SOS alert (service off by default) | moderators | position 1 day, the rest 90 days after it is closed |
| Copy of the student's steps, reminders, favourites and studies, for Rafiqi (off by default) | the student; Rafiqi, after consent | as soon as the consent is withdrawn, or with the account |
| Conversations with Rafiqi and the actions it proposed | the student | 30 days after the last message, or when the student erases them. A message filtered for safety is never written |
| Count of messages to Rafiqi and their cost | nobody by name | after 31 days |
| Send counters | nobody: names are keyed fingerprints | after 30 days |
| Administration log | super administrators | not automatic: random ids only, no message |

## On the student's device

Nothing after the tab is closed, unless the student agrees to keep it. Disability, health, home address and identity each need their own yes as well. The home address goes after 180 days. Signing out or erasing empties the device.

## When a student erases their data

1. The server checks the session (and the password again to erase the account), or the secret token of each request.
2. Posts, replies, requests, partner offers made from them, then the account, are erased. Another person's data is never touched.
3. Only after the server's yes does the device forget its tokens. If the server fails, nothing is forgotten and the student can try again.
4. The student chooses: only what they sent, or the account too.

What stays: the line "account.erase" with a random id in the administration log, and backups until they expire.

## Backups

- Data files and database rows are encrypted, so a backup is unreadable without `RAFIQI_DATA_KEYS`. Never store the keys with the backup.
- A restored backup brings erased people back. After any restore: open Administration > Journal, list the `account.erase` lines later than the backup, and remove those students again (their id is the target of the line) before reopening the app.
- Ask the host how long it keeps its own copies, and write it here: that is how long erased data can still exist, encrypted.
- `*.json.imported` files (left by the move to MySQL) are encrypted and removed after 30 days.
