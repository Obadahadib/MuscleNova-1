# MuscleNova status report

Last updated: 16 December 2026 — end of Phase 1 (Foundation).

## A. Implemented and tested

Covered by automated tests (`npm test`, 25 tests) and checked by hand in a browser on desktop and phone widths.

- Registration with validation, hashed passwords (scrypt) and duplicate-email protection
- Sign in, sign out, 30-day sessions stored hashed in the database, HTTP-only cookies
- Password reset by single-use, one-hour link; resetting signs out every device
- Email confirmation by single-use link, with a rate-limited "send again"
- Profile: name, date of birth, height, weight, experience, goal, training days, bio
- Account settings: change password, download my data (JSON), permanently delete account
- Three roles: regular user, trainer, administrator, enforced on the server
- Admin area (administrators only; everyone else gets a 404):
  - Overview with user counts, system status and an audit trail
  - User search, role changes, suspend and reactivate (suspension signs the user out at once)
  - Mail outbox viewer
  - Platform settings: tagline, support email, open or close registration
- Rate limiting on sign-in, registration and password reset
- Design system: colours, typography, buttons, cards, form fields, alerts, badges, empty and loading states, logo
- Responsive layout: sidebar on desktop, bottom tab bar on phones
- Database schema and first migration; embedded PostgreSQL that sets itself up

## B. Demo-mode features

- **Email.** No email provider is connected. Messages are stored in the database and shown in Admin → Mail. Nothing is actually delivered.

## C. Prepared but disabled

- PostgreSQL server support: set `DATABASE_URL` and run `npm run db:migrate`. Written, but **not yet tested against a real server** (none is installed on the development machine).

## D. Not built yet

| Phase | Contents |
|---|---|
| 2 | Muscle categories and muscle pages, exercise library, search and filters, fuller dashboard |
| 3 | Five AI coaches, routing, conversation history, demo mode, admin AI controls |
| 4 | Onboarding, workout generator and logging, progress tracking, nutrition, meal plans |
| 5 | Research library and CMS, interactive 3D anatomy |
| 6 | Trainer profile, clients, messaging, appointments (payments prepared, disabled) |
| 7 | Achievements, levels, notifications |
| 8 | Full test pass, security review, final delivery report |

The mobile app (`apps/mobile`) and the `ai/` and `anatomy/` folders are placeholders.

## E. Known limitations

- The rate limiter keeps its counters in memory, so it is correct for one server process only. A multi-server deployment needs a shared store.
- The embedded database allows one process at a time. Stop the dev server before running `npm run admin:create`.
- Browser end-to-end tests are not automated yet; the browser checks so far were done by hand. Planned with Playwright.
- A non-administrator who opens an `/admin` address gets a 404 page, but the browser tab title still reads "MuscleNova Admin".
- Trainer accounts exist as a role but have no trainer-specific screens until Phase 6.
