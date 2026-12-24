# SOS alerts to the team

Off unless `RAFIQI_SOS` is set. While it is off the app says that no alert leaves the screen, and shows 17, 14 and 1055. **Do not turn it on before every line below is true.**

## Before turning it on

- [ ] A named person on call for every hour announced, and a named replacement. Both have a moderator account in `/administration` and have practised.
- [ ] Two different Telegram chats: on call, and escalation. Sound on, mute off.
- [ ] A written answer to: who calls the student, when do we call 17 or 14 ourselves, who writes down what was done.
- [ ] A test alert taken in charge on a phone, and one left unanswered on purpose.
- [ ] A legal opinion on receiving alerts and positions.

```
RAFIQI_SOS={"days":[0,1,2,3,4],"from":"08:00","to":"20:00","chat":"-100…","escalation":"-100…"}
```
Days: 0 is Sunday. Hours: Algiers time, same day. A mistake in the value keeps the service off. `TEAM_ALERT_TELEGRAM_TOKEN` is needed too.

## What each status means

| Shown to the student | True only when |
|---|---|
| Sending failed / not sent | no clear yes from the server: no network, no answer, both chats refused |
| Sent, nobody has taken it | the alert is stored and Telegram accepted the message |
| A second person was told | nobody took it in 3 minutes, and the second chat accepted the message |
| Nobody has answered | 10 minutes without anyone: the student is told to call 17 or 14 |
| Taken in charge | a person pressed "Je la prends en charge" in Administration > Alertes SOS |

The Telegram message has no name, number, place or text. Escalation is checked by the student's screen every 10 seconds and by a timer on the server: if the phone goes off **and** the host stops the process, the second message may not leave. That is why the first chat must be watched, not only the second.
