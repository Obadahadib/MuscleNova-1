# MuscleNova status report

Last updated: 16 December 2026 — end of Phase 5 (science and anatomy), after a full review of the project on 17 December 2026.

## A. Implemented and tested

Covered by automated tests (`npm test`, 161 tests) and checked by hand in a browser on desktop and phone widths, except where section E says otherwise.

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
- **50 exercises** (seven need no equipment at all), each with description, starting position, step-by-step execution, breathing, primary and secondary muscles, equipment, difficulty, type, movement pattern, compound/isolation, training goals, suggested sets, reps and rest, common mistakes, safety points, easier and harder variations, and alternatives.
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

### Phase 5 — Science and anatomy

- **Research library.** 24 published studies, each with title, authors, journal, year, research type, MuscleNova's own summary, key findings, limitations, practical implications, a DOI link, a PubMed link, a free full-text link where one exists, a citation, related studies, related exercises, the relevant muscle groups and the matching coaches. Search by words; filter by topic (13 topics), muscle group and research type; browse topics with counts.
- **Where the studies came from.** The bibliographic details (title, authors, journal, year, DOI, PubMed number) were taken mechanically from the publishers' Crossref records and from PubMed on 16 December 2026 and are stored in `bibliography.json`; nothing in them was typed from memory. The seed refuses to load an article whose DOI has no such record. The set is 11 meta-analyses, 3 systematic reviews, 2 randomized trials, 4 narrative reviews and 4 position stands.
- **Evidence labelling.** Every article shows its research type with a plain explanation of how much weight that type of evidence carries, and a "Summary not expert-reviewed" badge. No abstract or paper text is copied; the pages link to the original publication.
- **Bookmarks.** Members can save and remove articles and list their bookmarks. Bookmarks are private and included in "Download my data".
- **Supplement guide** (under Nutrition). Creatine, protein powders, caffeine, beta-alanine and BCAAs: what each is, what the evidence says, potential benefits, limitations, possible risks and the research in the library it is based on, with an evidence rating. It states that no supplement is necessary, gives no doses and is marked as not medical advice.
- **3D anatomy explorer** (Anatomy page). A real three-dimensional model drawn with three.js: rotate, zoom, pan, front and back views, reset, hover to see a muscle's name, click or tap to select and highlight it. The panel beside it shows the muscle's group, location, function, subdivisions, training notes, recommended exercises, related research, and links to the full muscle guide and the matching coach. Muscles can also be chosen from a list (five groups, then the muscle), which is the keyboard, screen-reader and no-WebGL route; choosing a group tints it and turns the model to face it. 29 muscle regions are drawn; 8 deep muscles are in the list with a note saying why they are not drawn. Checked at desktop and phone widths.
- **Connections.** Muscle pages and exercise pages list related research; the global search includes research articles; in demo mode a coach asked about research lists matching library articles (and says so plainly when there are none) and never cites anything outside the library.
- **Admin → Research.** Create, edit, save as draft, publish, unpublish and delete articles; manage references, DOI and source links, topics, tags, muscle groups and related exercises; mark an article as expert-reviewed; edit and hide supplement entries. An article cannot be saved without a DOI or source link (unless it is an in-house educational article), links must be https, and duplicate DOIs are refused. All changes go to the audit trail.

## B. Demo-mode features

- **AI coaches.** All five run in demo mode. Replies are assembled by fixed rules from the MuscleNova library and the knowledge notes; **no AI model is involved**. Every reply is labelled "Demo response" and each coach page says so at the top. In this mode a coach can explain a muscle, give the technique for an exercise, compare exercises, recommend exercises and explain the topics covered by its notes. It can also list research-library articles that match a question. It cannot reason about a question the library does not cover, and it says so.

- **Email.** No email provider is connected. Messages are stored in the database and shown in Admin → Mail. Nothing is actually delivered.

## C. Prepared but disabled

- **Live AI (Anthropic Claude).** The connection is written, switched off, and needs four deliberate steps to use: a key on the server, the master switch, a live provider chosen for a coach, and budget remaining. It is covered by tests that use a stand-in provider, including the fallback when the provider fails. It has **never been run against the real paid service**, so treat the first live test as part of activation. See [ai-activation](ai-activation/README.md).
- PostgreSQL server support: set `DATABASE_URL`, run `npm run db:migrate` and `npm run db:seed`. Written, but **not yet tested against a real server** (none is installed on the development machine).

## D. Not built yet, or needing assets

| Item | State |
|---|---|
| Exercise images and video | None. No demonstration media is shown, because no properly licensed media has been sourced. Media upload in the admin area is not built. |
| Progress photos | Not built. The Progress page says so. Private file storage is needed first |
| Anatomically accurate 3D model | Not sourced. The explorer uses MuscleNova's own simplified figure (see E). A licensed model can replace it without changing the pages |
| Featured images for articles | Not built. No licensed images have been sourced, and there is no file upload yet |
| Expert-written articles and expert review | None exist. The article type and the review flag are ready for when a qualified person writes or reviews content |
| Adding a new supplement entry from the dashboard | Not built. The five entries can be edited and hidden; new ones are added in the seed file |
| Coaches using a member's plans, logs or diary | Not built. Coaches point to the Workouts page but do not read training or nutrition records |
| Barcode scanning and branded food products | Not built. Members can add their own foods by hand |
| Saved shopping-list ticks, printing or export of plans | Not built |
| Streaming of live answers | Not built. A live answer appears when complete |
| A second AI provider | Not built. The structure allows one to be added as a single file |
| Phase 6 | Trainer profile, clients, messaging, appointments (payments prepared, disabled) |
| Phase 7 | Achievements, levels, notifications |
| Phase 8 | Full test pass, security review, final delivery report |

The mobile app (`apps/mobile`) and the `ai/` folder are placeholders. The `anatomy/` folder documents the 3D model and where a licensed one would go.

## E. Known limitations

Found by the project review on 17 December 2026 and not fixed:

- **No email is delivered.** Password-reset and confirmation links are only stored for the administrator (Admin → Mail). A member who forgets their password cannot recover the account alone; the screens now say so. This also means any administrator can read a reset link and take over an account. Connect an email provider and hide link contents from the outbox before public launch.
- **Sign-in limits behind a proxy.** Limits per network address rely on a header a client can forge unless the hosting proxy overwrites it. Each account now also has its own limit (20 attempts per 15 minutes) that cannot be bypassed this way. Registration and password-reset limits are still per address only.
- **No equipment at all** gives a real but limited plan: there are no pulling or biceps exercises without something to pull on, and the plan says so.
- **Home plans for people with partial equipment** can still have short days; the plan warns when this happens.
- **Coach hand-over is word-based.** Everyday words such as "back", "row" or "fly" count as muscle terms, so a question like "when should I come back?" can be passed to the Back Coach by mistake.
- **Live AI has still never been run.** The review fixed three cost-control faults in the switched-off live path (history setting of 0 sent everything; the daily limit could be reset by deleting conversations; refused answers were recorded as free). They are covered by tests but not by a real call.
- **Unpublishing content that members already use.** A recipe or exercise an administrator unpublishes stays in members' plans but can no longer be opened or re-selected cleanly. Deleting an exercise removes it from members' saved plans; the delete screen now says so.
- **Registration tells a visitor whether an email is already registered**, and success or error banners take their text from the page address, so a crafted link can show a misleading banner (text only, no code can run).
- **Account deletion** removes the account, its records and stored messages addressed to it; the administrator audit trail keeps the email address of accounts an administrator acted on.
- **Diary portion changes** rescale the rounded figures stored when the food was logged, so correcting a very small portion to a large one can be a few percent off.
- **Admin pages were not clicked through in a browser** in this review either (no administrator sign-in was available to the reviewer). They are covered by automated tests, a code review, and the production build.

Already known:

- **Research summaries are not expert-reviewed.** The summaries, key findings, limitations and practical implications were drafted with AI assistance from the published abstracts only, not from the full papers. Every article page says so. A qualified person should review them before public launch; the admin area can then mark each one as reviewed.
- **The library is a starter set.** 24 studies cannot represent a field. Chest and shoulders have no study of their own, so those muscle pages show general muscle-growth research and say so. There is no single observational study and no expert article yet. Article details were fetched once and do not update themselves (corrections or retractions would not appear).
- **Supplement entries** rest only on the studies in the library and were also drafted with AI assistance, without review by a dietitian or doctor.
- **The 3D model is a simplified figure, not an anatomical model.** It is an original mannequin built from basic shapes in code. Muscle shapes, sizes and positions are approximate, deep muscles are not drawn, and it should not be used to learn exact anatomy. The page says this next to the model.
- **3D checks.** Checked by hand in one desktop browser engine at desktop and phone widths with mouse input. Real touch gestures (pinch, two-finger pan), other browsers and low-powered phones were not tested. Without WebGL the page shows a message and the list still works; that path was not exercised in a browser.
- **Admin → Research was not checked in a browser.** Its rules are covered by automated tests and the pages compile in the production build, but nobody has clicked through them yet.
- **Research search** matches words in titles, summaries, authors, journals and tags. It does not understand synonyms.
- **The workout generator is a rule set, not a coach.** It picks from 50 exercises using slot templates per split. It does not adapt week to week from logged results, and it does not interpret the free-text limitations note; it only shows a reminder. The rules were written with AI assistance from widely used programming conventions and have not been reviewed by a qualified coach.
- **Nutrition figures are estimates.** Energy equations can be off by several hundred calories for an individual. The protein, fat, fibre and water rules are common general guidelines, not individual advice, and carry no citations yet.
- **Food data.** Values are per 100 g and the default portion is 100 g for USDA foods, because the source list has no household servings. A nutrient the source does not report is shown as "not reported" and counted as zero. Cooked pasta and quinoa are not in the list yet (the free USDA key hit its hourly limit while fetching). The data was retrieved once on 16 December 2026 and does not update itself.
- **Recipes** were written with AI assistance and have not been cooked and tested. Nutrition is calculated from raw ingredient weights. Diet and allergen tags were set by hand and cover nine common allergens only; the pages tell members to check labels.
- **Meal plans** rotate through the recipe collection, so a week repeats dishes, and daily totals land near the target rather than on it (within about 10 to 15%; a one-day plan checked by hand came out 12% over).
- **Dates** for workouts, the diary and "today" use UTC, so close to midnight the day can differ from the member's local date.
- **Streak** counts consecutive weeks with at least one completed workout, not days.
- **Training volume** counts weight × repetitions, so bodyweight sets logged without a weight add nothing to it.
- The charts were checked with only a few days of real entries; long histories are covered by automated tests of the numbers, not by eye.
- Deleting training records keeps the questionnaire answers; deleting nutrition records keeps the nutrition profile. Deleting the account removes everything.
- **Coach content review.** The 19 knowledge notes (progressive overload, hypertrophy, recovery, rotator cuff, pressing and pulling mechanics and so on) are general coaching guidance written with AI assistance, without citations, and have not been reviewed by a qualified professional. Review and edit them in Admin → AI coaches → Knowledge notes.
- **Demo matching is simple.** It works on keywords and exercise names. Unusual phrasing can produce "I don't have a prepared answer", and the safety screen can be over-cautious: any mention of words such as "pain" or "hurts" triggers the referral reply.
- **Avatars** are simple vector illustrations drawn in code. They are original but basic; commissioned artwork could replace them later.
- **AI cost figures are estimates** from token counts and published prices. The provider's bill is the source of truth.
- Coaches, foods and recipes are not included in the global search.
- **Content review.** The muscle and exercise texts are standard textbook-level anatomy and widely accepted coaching technique, written with AI assistance. They carry no citations yet and have not been reviewed by a qualified professional. The owner should review them before public launch.
- Suggested sets, reps and rest are general guidance ranges, not individual prescriptions, and are labelled as such.
- The arms category has only isolation exercises, so its dashboard recommendation is an isolation movement.
- The rate limiter keeps its counters in memory, so it is correct for one server process only.
- The embedded database allows one process at a time. Stop the dev server before running `npm run admin:create` or `npm run db:seed`.
- Browser end-to-end tests are not automated yet; browser checks so far were done by hand. Planned with Playwright.
- A non-administrator who opens an `/admin` address gets a 404 page, but the browser tab title still reads "MuscleNova Admin".
- Admins cannot yet create new muscles or move a muscle between categories from the dashboard; they can edit all muscle text.
- Trainer accounts exist as a role but have no trainer-specific screens until Phase 6.
