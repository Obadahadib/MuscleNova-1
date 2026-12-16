# MuscleNova status report

Last updated: 16 December 2026 — end of Phase 2 (Core fitness platform).

## A. Implemented and tested

Covered by automated tests (`npm test`, 44 tests) and checked by hand in a browser on desktop and phone widths.

### Phase 1 — Foundation

- Registration with validation, hashed passwords (scrypt) and duplicate-email protection
- Sign in, sign out, 30-day sessions stored hashed in the database, HTTP-only cookies
- Password reset by single-use, one-hour link; resetting signs out every device
- Email confirmation by single-use link, with a rate-limited "send again"
- Profile: name, date of birth, height, weight, experience, goal, training days, bio
- Account settings: change password, download my data (JSON), permanently delete account
- Three roles: regular user, trainer, administrator, enforced on the server
- Admin: overview with counts, system status and audit trail; user search, role changes, suspend and reactivate; mail outbox viewer; platform settings
- Rate limiting on sign-in, registration and password reset
- Design system and responsive layout (sidebar on desktop, scrolling tab bar on phones)

### Phase 2 — Core fitness platform

- **Five primary muscle categories** (Arms, Shoulders, Chest, Back, Legs). The database itself refuses a sixth.
- **43 muscles** with location, function, origin and insertion where appropriate, main movements, training notes and common mistakes. Subdivisions (for example the four quadriceps muscles) sit under their group.
- **43 exercises**, each with description, starting position, step-by-step execution, breathing, primary and secondary muscles, equipment, difficulty, type, movement pattern, compound/isolation, training goals, suggested sets, reps and rest, common mistakes, safety points, easier and harder variations, and alternatives.
- **Exercise library**: search by name, and filter by category, specific muscle (a group includes its subdivisions), equipment, machine/free weights/bodyweight, difficulty, compound/isolation, exercise type and training goal.
- **Favorites** and **recently viewed**, private to each user.
- **Comparison** of two to four exercises side by side, with differing rows highlighted.
- **Related exercises** on each exercise page (same primary muscle).
- **Muscle pages** listing the exercises that target or also work each muscle.
- **Search** across exercises and muscles.
- **Dashboard**: recommended exercises (one per category, within the user's experience level) and recently viewed.
- **Admin → Exercises**: create, edit, delete, publish and unpublish; drafts are hidden from users.
- **Admin → Anatomy**: edit category descriptions and each muscle's text.
- **Admin → Equipment**: add and delete equipment (deletion refused while an exercise uses it).

## B. Demo-mode features

- **Email.** No email provider is connected. Messages are stored in the database and shown in Admin → Mail. Nothing is actually delivered.

## C. Prepared but disabled

- PostgreSQL server support: set `DATABASE_URL`, run `npm run db:migrate` and `npm run db:seed`. Written, but **not yet tested against a real server** (none is installed on the development machine).

## D. Not built yet, or needing assets

| Item | State |
|---|---|
| Exercise images and video | None. No demonstration media is shown, because no properly licensed media has been sourced. Media upload in the admin area is not built. |
| Links from muscles and exercises to scientific articles | Waits for the research library (Phase 5) |
| Links from muscles to their AI coach | Waits for the coaches (Phase 3) |
| Phase 3 | Five AI coaches, routing, conversation history, demo mode, admin AI controls |
| Phase 4 | Onboarding, workout generator and logging, progress tracking, nutrition, meal plans |
| Phase 5 | Research library and CMS, interactive 3D anatomy |
| Phase 6 | Trainer profile, clients, messaging, appointments (payments prepared, disabled) |
| Phase 7 | Achievements, levels, notifications |
| Phase 8 | Full test pass, security review, final delivery report |

The mobile app (`apps/mobile`) and the `ai/` and `anatomy/` folders are placeholders.

## E. Known limitations

- **Content review.** The muscle and exercise texts are standard textbook-level anatomy and widely accepted coaching technique, written with AI assistance. They carry no citations yet and have not been reviewed by a qualified professional. The owner should review them before public launch.
- Suggested sets, reps and rest are general guidance ranges, not individual prescriptions, and are labelled as such.
- The arms category has only isolation exercises, so its dashboard recommendation is an isolation movement.
- The rate limiter keeps its counters in memory, so it is correct for one server process only.
- The embedded database allows one process at a time. Stop the dev server before running `npm run admin:create` or `npm run db:seed`.
- Browser end-to-end tests are not automated yet; browser checks so far were done by hand. Planned with Playwright.
- A non-administrator who opens an `/admin` address gets a 404 page, but the browser tab title still reads "MuscleNova Admin".
- Admins cannot yet create new muscles or move a muscle between categories from the dashboard; they can edit all muscle text.
- Trainer accounts exist as a role but have no trainer-specific screens until Phase 6.
