# Database

PostgreSQL. The schema is defined in TypeScript at `apps/web/src/server/db/schema.ts`; the SQL files in `migrations/` are generated from it and are what actually runs.

## Tables (Phase 1)

| Table | Purpose |
|---|---|
| `users` | Accounts: email (unique), password hash, name, role, status |
| `profiles` | One per user: body and training details. Deleted with the user |
| `sessions` | Signed-in devices. Stores a hash of the cookie token, never the token |
| `auth_tokens` | Single-use password-reset and email-verification tokens (hashed) |
| `email_outbox` | Development mail store, shown in Admin → Mail |
| `system_settings` | Key/value platform settings edited in the admin area |
| `audit_log` | Record of administrator actions |

## Changing the schema

```bash
cd apps/web
# 1. edit src/server/db/schema.ts
npm run db:generate -- --name describe_the_change
# 2. review the new file in database/migrations, then commit it
```

Never edit a migration that has already been applied somewhere; add a new one.

## Applying migrations

- **Embedded database (default):** automatic every time the app starts.
- **PostgreSQL server:** `npm run db:migrate` with `DATABASE_URL` set.
