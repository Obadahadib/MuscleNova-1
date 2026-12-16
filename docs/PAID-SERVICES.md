# Paid services

**Nothing paid is connected or active.** This page lists what may cost money later, and why. Each item stays off until the owner explicitly decides to turn it on.

| Service | Needed for | State today | When it becomes necessary |
|---|---|---|---|
| AI model API (Anthropic) | Live answers from the five coaches | Built, switched off. Coaches run in free demo mode. See [ai-activation](ai-activation/README.md) | When you want real AI responses instead of prepared demo answers |
| Email delivery | Sending reset and verification emails to real inboxes | Local outbox only | Before real users sign up |
| Hosting | Making the site reachable on the internet | Runs only on your computer | When you launch |
| Hosted PostgreSQL | Production database | Embedded local database | When you launch |
| Domain name | A custom address | None | Optional at launch |
| Payment processor | Paid coaching | Not built; will ship disabled (Phase 6) | When you start charging clients |
| Push notifications | Phone notifications | Not built (Phase 7 uses in-app notifications) | With the mobile apps |
| Apple / Google developer accounts | Publishing mobile apps | Not started | When the mobile apps are ready |

## Safeguards in the design

- Each integration sits behind one module and one environment variable, so turning it on does not require redesigning the app.
- An API key alone will not activate anything: each integration also needs an explicit on switch.
- Live AI needs four things at once: a key on the server, the master switch, a coach set to a live provider, and spend within the monthly budget. Usage and estimated cost are tracked per coach.

Activation guides are added to this folder as each integration is built.
