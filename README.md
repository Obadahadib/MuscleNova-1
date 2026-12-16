# MuscleNova

A science-based fitness, bodybuilding and personal-training platform.

MuscleNova is being built in eight phases. **Phases 1 (Foundation), 2 (anatomy and exercise library), 3 (five AI coaches, in free demo mode), 4 (workout plans, logging, progress, nutrition and meal plans) and 5 (research library, supplement guide and 3D anatomy explorer) are complete.** See [docs/STATUS.md](docs/STATUS.md) for an honest list of what works today and what does not exist yet.

## Quick start

Requirements: [Node.js](https://nodejs.org) 20.9 or newer. Nothing else — no Docker, no database install, no accounts, no payment.

```bash
cd apps/web
npm install
cp ../../.env.example .env.local   # then set ADMIN_PASSWORD in .env.local
npm run admin:create               # creates your administrator account
npm run dev                        # http://localhost:3000
```

The database is an embedded PostgreSQL that lives in `apps/web/.data/` and creates itself on first start.

## Everyday commands (run in `apps/web`)

| Command | What it does |
|---|---|
| `npm run dev` | Start the app for development |
| `npm test` | Run the automated tests |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run build` then `npm start` | Production build and server |
| `npm run db:generate` | Create a migration after changing the schema |
| `npm run db:migrate` | Apply migrations (needed for a real PostgreSQL server) |
| `npm run db:seed` | Add any missing starter content (muscles, equipment, exercises, coaches, foods, recipes) |
| `npm run admin:create` | Create or promote the administrator from `.env.local` |

## Repository layout

```
apps/web/        Next.js application: public site, user area, admin area, server code
apps/mobile/     Reserved for the future iOS/Android app (not started)
database/        SQL migrations (generated from apps/web/src/server/db/schema.ts)
ai/              Notes on the coach configurations (the code is in apps/web/src/server/ai)
anatomy/         Notes on the 3D anatomy model and its licence
assets/          Branding
docs/            Architecture, installation, database, deployment, paid services, status
```

## Documentation

- [Status report](docs/STATUS.md) — implemented, demo, disabled, missing
- [Architecture and technology choices](docs/architecture/README.md)
- [Installation and environment variables](docs/installation/README.md)
- [Database and migrations](database/README.md)
- [Deployment](docs/deployment/README.md)
- [Paid services: what is off and how to turn it on later](docs/PAID-SERVICES.md)
- [Activating the live AI coaches](docs/ai-activation/README.md)

## Data sources

Food composition data comes from USDA FoodData Central (Foundation Foods and SR Legacy), which is in the public domain. Each food keeps its USDA record number. See [docs/STATUS.md](docs/STATUS.md) for its limits.

## Cost

Everything in this repository runs on free, open-source software. No paid service is connected or activated.
