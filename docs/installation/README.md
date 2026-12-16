# Installation

## Requirements

- Node.js 20.9 or newer (includes npm)
- Git

## Steps

```bash
git clone https://github.com/Obadahadib/MuscleNova-1.git
cd MuscleNova-1/apps/web
npm install
cp ../../.env.example .env.local
```

Open `apps/web/.env.local` and set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 10 characters, with a letter and a number). Then:

```bash
npm run admin:create
npm run dev
```

Open http://localhost:3000 and sign in with the administrator email and password. The admin area is at `/admin`.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `APP_URL` | No (default `http://localhost:3000`) | Base address used in email links |
| `DATABASE_URL` | No | Empty: embedded database. `postgres://…`: a PostgreSQL server |
| `PGLITE_DIR` | No (default `.data/pglite`) | Where the embedded database stores its files |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Only for `npm run admin:create` | The administrator account to create |

`.env.local` is ignored by git. Only `.env.example`, which holds placeholders, is committed.

## Testing verification and reset emails locally

No email is sent. Sign in as the administrator, open **Admin → Mail**, and use the link inside the stored message.

## Resetting the local database

Stop the dev server and delete the folder `apps/web/.data`. It is recreated empty on the next start; run `npm run admin:create` again.

## Running the tests

```bash
npm test
```

Tests use a throwaway in-memory database and never touch your local data.
