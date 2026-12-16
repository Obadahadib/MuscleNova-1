# Architecture

## Technology choices

| Area | Choice | Reason |
|---|---|---|
| Language | TypeScript (strict) | One language across client, server and tests |
| Web framework | Next.js 16 (App Router) + React 19 | Server rendering, server actions and route handlers in one project; no separate API server to host |
| Styling | Tailwind CSS 4 with design tokens in `globals.css` | Consistent design system, small CSS |
| Database | PostgreSQL | Relational data with foreign keys; scales from laptop to hosted |
| Local database | PGlite (PostgreSQL compiled to WebAssembly) | Real PostgreSQL behaviour with no install and no cost |
| ORM and migrations | Drizzle ORM + drizzle-kit | Typed queries, plain SQL migration files |
| Validation | Zod | One schema validates every input on the server |
| Passwords | scrypt from Node's built-in crypto | Memory-hard, no third-party dependency |
| Tests | Vitest | Fast; runs server logic against an in-memory PostgreSQL |

All of it is open source and free.

## Layers

```
Browser
  │  forms → server actions            (src/app/actions/*)
  ▼
Request layer: cookies, redirects      (src/server/auth/session.ts)
  ▼
Services: all rules and permissions    (src/server/auth/service.ts, src/server/admin/service.ts, …)
  ▼
Database access                        (src/server/db/client.ts, schema.ts)
  ▼
PostgreSQL (embedded locally, or a server via DATABASE_URL)
```

Rules that matter:

- **Services own the rules.** Pages and actions are thin. Every permission check lives in a service function, so it holds no matter which screen calls it, and it is what the tests exercise.
- **Services do not import Next.js.** That keeps them testable and reusable by a future mobile API.
- **Nothing sensitive reaches the browser.** Password hashes are stripped by the `SafeUser` type; secrets are read only from server environment variables.

## Security model

- Session token: 32 random bytes in an HTTP-only, SameSite=Lax cookie (Secure in production). Only its SHA-256 hash is stored.
- Reset and verification tokens: random, hashed at rest, single use, time limited.
- Sign-in gives the same error for a wrong password and an unknown email, and does the same amount of hashing work for both.
- Admin functions call `assertAdmin` on the server. Admin pages return 404 to everyone else.
- Server actions are protected against cross-site requests by Next.js origin checks.
- Security headers are set in `next.config.ts`.
- Deleting an account removes its profile, sessions and tokens by cascade.

## Library module (Phase 2)

- `src/server/library/taxonomy.ts` — the fixed vocabularies (categories, difficulty, movement patterns, goals) used by the database layer, validation, seed content and UI.
- `src/server/library/service.ts` — reading: lists, filters, detail, comparison, search, favorites, history, recommendations. Never returns drafts.
- `src/server/library/admin.ts` — writing: exercises, muscle text, equipment. Administrator only, validated with Zod.
- `src/server/library/seed/` — starter content, added only where missing.

## AI coach module (Phase 3)

Everything is in `src/server/ai/`. A question passes through these steps in order:

1. `service.ts` — checks the coach is on, the burst and daily limits, and that the conversation belongs to the member.
2. `safety.ts` — pain, injury and drug questions get a fixed referral reply. No model is involved.
3. `routing.ts` — works out which of the five categories the question is about; another coach's topic gets a hand-over reply.
4. `retrieval.ts` — collects muscles, exercises and knowledge notes, from this coach's category only, within the coach's limits.
5. `config.ts` — decides demo or live. Live needs a server key, the master switch, a live provider on the coach, and budget remaining.
6. `providers/` — `demo.ts` assembles a reply from the retrieved content with fixed rules (it is not a model); `anthropic.ts` calls Claude. Both implement the `CoachProvider` interface in `types.ts`, so adding a provider is one file plus one line in `index.ts` and `catalog.ts`.
7. `service.ts` — stores the reply with its source and writes an `ai_usage` row. A provider error is logged and the member gets a labelled demo reply.

`prompt.ts` builds the model input: a stable system prompt per coach (cacheable), with profile and library content sent alongside the question. `admin.ts` holds the administrator controls. Activation steps are in [../ai-activation](../ai-activation/README.md).

## Adding a feature (pattern for later phases)

1. Add tables to `src/server/db/schema.ts`, run `npm run db:generate`.
2. Write a service in `src/server/<feature>/service.ts` with its permission checks.
3. Write tests in `tests/<feature>.test.ts`.
4. Add server actions and pages.

## Planned integration points

| Integration | Where it plugs in | State |
|---|---|---|
| Email provider | `src/server/mail.ts` | Local outbox only |
| AI provider | `src/server/ai/` (Phase 3), configs in `/ai` | Not built |
| Payments | Phase 6 | Not built |
| Shared rate-limit store | `src/server/auth/rate-limit.ts` | In memory |
