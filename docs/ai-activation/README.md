# Activating the live AI coaches

**Today every coach runs in demo mode.** No AI provider is called and nothing is charged. This guide explains how to switch to live AI later, when you decide to. Nothing here happens by itself.

> The live connection is written and covered by automated tests that use a stand-in for the provider. It has **not** been run against the real paid service, because that would cost money. Expect to test it yourself in step 7.

## 1. Supported providers

One: **Anthropic (Claude)**, through Anthropic's official software library. The code is organised so that another provider can be added as one new file in `apps/web/src/server/ai/providers/` without changing the rest of the application.

Selectable models (prices per million tokens, as published in November 2026 — check the provider's pricing page for current figures):

| Model | Input | Output | Notes |
|---|---|---|---|
| Claude Opus 5.5 | $4 | $20 | Default. Most capable of the three |
| Claude Sonnet 5.5 | $2 | $10 | Cheaper |
| Claude Haiku 5.5 | $0.10 | $0.50 | Cheapest and fastest |

A typical coach answer uses a few thousand tokens. You choose the model per coach.

## 2. Accounts you need

An Anthropic developer account at the Claude Console (`platform.claude.com`). This is separate from a Claude.ai chat subscription: a chat subscription does not include API usage.

## 3. Payment

Yes. API usage is paid, and the Console requires billing to be set up before a key will work. Read the current terms in the Console before adding a payment method. Set a spending limit there as well (see step 8).

## 4. Keys you need

One API key from the Console. Create it yourself; never paste it into a chat, an email or the admin dashboard.

## 5. Where the key goes

In the **server environment only**, as `ANTHROPIC_API_KEY`:

- On your computer: add the line `ANTHROPIC_API_KEY=...` to `apps/web/.env.local`. That file is ignored by Git and is never uploaded.
- On a hosting service: add it in the host's "environment variables" or "secrets" screen.

Restart the app afterwards. The key is never stored in the database, never sent to the browser and never shown in the admin area — the dashboard only reports whether a key is present.

**Adding the key does not turn anything on.** Three more deliberate steps are required.

## 6. Turning on live AI

In **Admin → AI coaches**:

1. Under *Limits and safety*, set the **monthly budget** you are comfortable with, then tick the **Live AI master switch** and save.
2. Click **Edit** on a coach, change *Answer source* from "Demo mode" to "Anthropic (Claude)", choose a model, and save.
3. Repeat step 2 for each coach you want live. Coaches you leave on "Demo mode" stay free.

The *Live AI checklist* on that page shows which of the four conditions are met: key present, master switch on, coach set to a live provider, and spend within budget. A coach uses live AI only when all four are true.

## 7. Testing

1. Switch **one** coach to live and leave the rest in demo mode.
2. Open that coach in the user area. Its badge should read **Live AI** instead of **Demo mode**.
3. Ask a question. The answer should be labelled **Live AI**.
4. Back in Admin → AI coaches, check *Usage this month*: the coach should show one live reply with token counts and an estimated cost.
5. If something is wrong, the member still gets an answer — a demo response with a note that live AI was unavailable — and the cause appears under *Recent provider errors* (for example "auth" for a rejected key).

## 8. Usage limits

| Limit | Where | Default |
|---|---|---|
| Monthly budget | Admin → AI coaches | $5. When the estimated spend reaches it, every coach falls back to demo mode until the next month. A budget of $0 blocks live AI |
| Messages per member per day | Admin → AI coaches | 40 |
| Burst limit | Built in | 12 messages per minute per member |
| Maximum answer length | Admin → AI coaches | 4,000 tokens per answer |
| Conversation memory | Admin → AI coaches | The last 12 messages are sent with each question |
| Question length | Built in | 1,500 characters |

The budget inside MuscleNova is an **estimate** calculated from token counts and published prices; it deliberately rounds up. For a hard guarantee, also set a spending limit in the provider's Console, which is enforced by the provider itself.

Pain, injury and drug questions, and questions that belong to a different coach, are answered by fixed rules before any model is called, so they cost nothing even in live mode.

## 9. Monitoring usage and cost

- **Admin → AI coaches → Usage this month**: replies, live replies, errors, tokens and estimated cost for each coach.
- **Admin → Overview**: coach replies in the last 7 days and the current AI status.
- **The provider's Console**: the actual bill. This is the source of truth.

## 10. Stopping immediately

Any one of these stops live AI at once:

- **Everything:** Admin → AI coaches → untick *Live AI master switch* → Save. All coaches return to demo mode.
- **One coach's live AI:** Edit the coach and set *Answer source* back to "Demo mode".
- **One coach entirely:** click **Switch off** next to it. Members can no longer message that coach at all.
- **At the source:** delete or disable the API key in the provider's Console, or remove `ANTHROPIC_API_KEY` from the server and restart.

## What the model is sent

When a coach is live, each request contains: that coach's instructions and response rules, the platform safety rules, the member's first name, experience level, goal and training days, relevant entries from the MuscleNova library, recent messages from that conversation, and the question. It does not contain the member's email, date of birth, height, weight or password. Mention this in your privacy policy before launch.

One technical note: for the Opus and Sonnet models, the request also asks the provider to retry on a fallback model if the first one declines to answer. A retry is billed at the fallback model's own price. Recorded cost uses the model that actually answered.
