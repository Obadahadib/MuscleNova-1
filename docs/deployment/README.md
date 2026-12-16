# Deployment

MuscleNova is not deployed anywhere. This page describes what a deployment needs when you decide to do one. Nothing here has been activated, and nothing here has been tested on a live host yet.

## What a host must provide

1. **Node.js 20.9+** to run `npm run build` and `npm start` in `apps/web`.
2. **A PostgreSQL database.** The embedded database is for one process on one machine with a persistent disk; a real deployment should use a PostgreSQL server.
3. **Environment variables**: `APP_URL` (your public https address) and `DATABASE_URL`.
4. **HTTPS.** Session cookies are marked Secure in production.

## Steps

```bash
cd apps/web
npm ci
npm run db:migrate      # with DATABASE_URL set
npm run build
npm run admin:create    # once, with ADMIN_* set
npm start
```

## Before going live

- Connect an email provider in `src/server/mail.ts`; until then nobody receives reset or verification emails.
- If you run more than one server instance, replace the in-memory rate limiter with a shared store.
- Put the app behind a proxy that sets `X-Forwarded-For` correctly, because rate limiting uses the client address.
- Take database backups.

## Cost

Several hosts and PostgreSQL providers offer free tiers, with limits that change over time. Check current terms before choosing one; see [PAID-SERVICES.md](../PAID-SERVICES.md). No hosting account has been created for this project.
