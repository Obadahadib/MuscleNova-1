# MuscleNova status report

Last updated: 16 December 2026 — end of Phase 4 (training and nutrition).

## A. Implemented and tested

Covered by automated tests (`npm test`, 128 tests) and checked by hand in a browser on desktop and phone widths.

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

### Phase 3 — AI coach architecture

- **Five coaches** (Arms, Shoulders, Chest, Back, Legs), each with its own instructions, description, specialties, response rules, knowledge notes, retrieval limits, avatar, model setting and on/off switch. The database cannot hold a sixth.
- **Routing.** A coach asked about another coach's area says so, names the right coach and offers a one-click hand-over that carries the question across. General training questions are answered by whichever coach is asked.
- **Safety screen.** Questions about pain, injury or medical conditions get a fixed reply advising a qualified healthcare professional; questions about steroids and similar drugs are declined. This runs before anything else, in demo and live mode.
- **Conversations.** Saved per member and per coach, private to the member, with a list of earlier conversations and permanent deletion.
- **Knowledge retrieval.** Each coach reads only its own category of the exercise and anatomy library, plus its knowledge notes and the notes shared by all coaches.
- **Profile context.** Recommendations respect the member's experience level.
- **Avatars.** Six original illustrated avatars; each member can choose one per coach.
- **Limits.** Messages per member per day, a burst limit, question length, answer length and a monthly budget.
- **Usage tracking.** Every reply is recorded with provider, model, tokens, estimated cost and any error.
- **Admin → AI coaches.** Switch each coach on or off; edit instructions, descriptions, avatars, provider and model; manage knowledge notes; set limits and safety rules; review usage and errors; master switch for live AI.
- Coaches are linked from the dashboard and from every muscle page.

### Phase 4 — Training and nutrition

None of this uses an AI model. Plans, targets and meal plans are produced by fixed, documented rules, and the screens say so.

- **Training questionnaire.** Age, height, weight, experience, main goal, training days, session length, gym or home, available equipment, preferred split, up to two priority muscle groups, exercises to include, exercises to avoid, and a free-text note on limitations.
- **Workout generator.** Builds a weekly plan (Full Body, Upper/Lower, Push/Pull/Legs or Body-part) with training days, exercise order, sets, repetition ranges and rest. It only uses exercises that match the member's equipment and experience and leaves out avoided exercises. Every plan carries a "Why this plan" explanation, direct sets per muscle group, progression advice and any warnings, and states that it is a starting point, not a guarantee.
- **Plan editing.** Rename, duplicate, delete, set as active; add, rename, reschedule and remove days; add, replace, reorder and remove exercises; change sets, repetitions and rest. Empty custom plans can be built by hand. Up to 20 plans per member.
- **Workout logging.** Start a workout from a plan day or a free workout, record weight and repetitions per set, see the previous performance of each exercise, add or remove exercises on the day, add notes, finish, correct later, or delete.
- **Progress.** Workouts this week against the plan, weekly streak, weekly and monthly charts of completed workouts and training volume, per-exercise performance chart, personal records, body weight chart, and body measurements (waist, chest, hips, upper arm, thigh). Every chart has a table view.
- **Nutrition targets.** Daily calories, protein, carbohydrate, fat, fibre and water, estimated with the Mifflin-St Jeor equation and standard activity factors. The page shows how each figure was worked out and states that these are estimates, not a medical prescription. Members under 18 are never given a calorie deficit.
- **Food database.** 381 foods from USDA FoodData Central (public domain), each keeping its USDA record number, with calories, protein, carbohydrate, fat, fibre and five micronutrients where the source reports them. Searchable, with the source shown for every food.
- **Food diary.** Log foods by weight to breakfast, lunch, dinner or snacks on any date; change portions; remove entries; daily totals against targets; 14-day calorie history; recently logged foods; private custom foods (up to 200).
- **Recipes.** 17 original recipes with ingredients by weight, preparation steps, servings, time, diet and allergen tags, and nutrition calculated from the ingredients. A recipe can be added to the diary in one step.
- **Meal plans.** One-day or seven-day plans that respect the member's dietary preference and allergens and scale portions towards the calorie target; swap dishes, change servings, add and remove dishes; a combined shopping list. Up to 10 plans per member.
- **Dashboard.** Today's or the next workout, this week's schedule and completion, streak, and today's calories and macronutrients.
- **Privacy.** All training, measurement and nutrition records are private to the member and included in "Download my data". Settings has separate controls to delete all training records or all nutrition records.
- **Admin → Nutrition.** Add, edit and delete shared foods; create, edit, publish, unpublish and delete recipes and their ingredients. Changes are written to the audit trail.

## B. Demo-mode features

- **AI coaches.** All five run in demo mode. Replies are assembled by fixed rules from the MuscleNova library and the knowledge notes; **no AI model is involved**. Every reply is labelled "Demo response" and each coach page says so at the top. In this mode a coach can explain a muscle, give the technique for an exercise, compare exercises, recommend exercises and explain the topics covered by its notes. It cannot reason about a question the library does not cover, and it says so.

- **Email.** No email provider is connected. Messages are stored in the database and shown in Admin → Mail. Nothing is actually delivered.

## C. Prepared but disabled

- **Live AI (Anthropic Claude).** The connection is written, switched off, and needs four deliberate steps to use: a key on the server, the master switch, a live provider chosen for a coach, and budget remaining. It is covered by tests that use a stand-in provider, including the fallback when the provider fails. It has **never been run against the real paid service**, so treat the first live test as part of activation. See [ai-activation](ai-activation/README.md).
- PostgreSQL server support: set `DATABASE_URL`, run `npm run db:migrate` and `npm run db:seed`. Written, but **not yet tested against a real server** (none is installed on the development machine).

## D. Not built yet, or needing assets

| Item | State |
|---|---|
| Exercise images and video | None. No demonstration media is shown, because no properly licensed media has been sourced. Media upload in the admin area is not built. |
| Links from muscles and exercises to scientific articles | Waits for the research library (Phase 5) |
| Coaches recommending research articles | Waits for the research library (Phase 5). Asked about research, a coach says the library is not built and invents nothing |
| Progress photos | Not built. The Progress page says so. Private file storage is needed first |
| Supplements section | Not built. It needs the research library (Phase 5) so that claims can be tied to sources |
| Coaches using a member's plans, logs or diary | Not built. Coaches point to the Workouts page but do not read training or nutrition records |
| Barcode scanning and branded food products | Not built. Members can add their own foods by hand |
| Saved shopping-list ticks, printing or export of plans | Not built |
| Streaming of live answers | Not built. A live answer appears when complete |
| A second AI provider | Not built. The structure allows one to be added as a single file |
| Phase 5 | Research library and CMS, interactive 3D anatomy |
| Phase 6 | Trainer profile, clients, messaging, appointments (payments prepared, disabled) |
| Phase 7 | Achievements, levels, notifications |
| Phase 8 | Full test pass, security review, final delivery report |

The mobile app (`apps/mobile`) and the `ai/` and `anatomy/` folders are placeholders.

## E. Known limitations

- **The workout generator is a rule set, not a coach.** It picks from 43 exercises using slot templates per split. It does not adapt week to week from logged results, and it does not interpret the free-text limitations note; it only shows a reminder. The rules were written with AI assistance from widely used programming conventions and have not been reviewed by a qualified coach.
- **Nutrition figures are estimates.** Energy equations can be off by several hundred calories for an individual. The protein, fat, fibre and water rules are common general guidelines, not individual advice, and carry no citations yet.
- **Food data.** Values are per 100 g and the default portion is 100 g for USDA foods, because the source list has no household servings. A nutrient the source does not report is shown as "not reported" and counted as zero. Cooked pasta and quinoa are not in the list yet (the free USDA key hit its hourly limit while fetching). The data was retrieved once on 16 December 2026 and does not update itself.
- **Recipes** were written with AI assistance and have not been cooked and tested. Nutrition is calculated from raw ingredient weights. Diet and allergen tags were set by hand and cover nine common allergens only; the pages tell members to check labels.
- **Meal plans** rotate through the recipe collection, so a week repeats dishes, and daily totals land near the target rather than on it (typically within about 10%).
- **Dates** for workouts, the diary and "today" use UTC, so close to midnight the day can differ from the member's local date.
- **Streak** counts consecutive weeks with at least one completed workout, not days.
- **Training volume** counts weight × repetitions, so bodyweight sets logged without a weight add nothing to it.
- The charts were checked with only a few days of real entries; long histories are covered by automated tests of the numbers, not by eye.
- Deleting training records keeps the questionnaire answers; deleting nutrition records keeps the nutrition profile. Deleting the account removes everything.
- **Coach content review.** The 19 knowledge notes (progressive overload, hypertrophy, recovery, rotator cuff, pressing and pulling mechanics and so on) are general coaching guidance written with AI assistance, without citations, and have not been reviewed by a qualified professional. Review and edit them in Admin → AI coaches → Knowledge notes.
- **Demo matching is simple.** It works on keywords and exercise names. Unusual phrasing can produce "I don't have a prepared answer", and the safety screen can be over-cautious: any mention of words such as "pain" or "hurts" triggers the referral reply.
- **Avatars** are simple vector illustrations drawn in code. They are original but basic; commissioned artwork could replace them later.
- **AI cost figures are estimates** from token counts and published prices. The provider's bill is the source of truth.
- Coaches are not included in the global search yet.
- **Content review.** The muscle and exercise texts are standard textbook-level anatomy and widely accepted coaching technique, written with AI assistance. They carry no citations yet and have not been reviewed by a qualified professional. The owner should review them before public launch.
- Suggested sets, reps and rest are general guidance ranges, not individual prescriptions, and are labelled as such.
- The arms category has only isolation exercises, so its dashboard recommendation is an isolation movement.
- The rate limiter keeps its counters in memory, so it is correct for one server process only.
- The embedded database allows one process at a time. Stop the dev server before running `npm run admin:create` or `npm run db:seed`.
- Browser end-to-end tests are not automated yet; browser checks so far were done by hand. Planned with Playwright.
- A non-administrator who opens an `/admin` address gets a 404 page, but the browser tab title still reads "MuscleNova Admin".
- Admins cannot yet create new muscles or move a muscle between categories from the dashboard; they can edit all muscle text.
- Trainer accounts exist as a role but have no trainer-specific screens until Phase 6.
