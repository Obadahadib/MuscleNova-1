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

## Tables (Phase 2)

| Table | Purpose |
|---|---|
| `muscle_categories` | The five primary categories. A CHECK constraint allows only arms, shoulders, chest, back, legs |
| `muscles` | Anatomical muscles; `parent_id` marks a subdivision of a group |
| `equipment` | Equipment list with its kind (free weight, machine, cable, bodyweight, band) |
| `exercises` | Exercise content, with `status` draft or published |
| `exercise_muscles` | Which muscles an exercise trains; one row per exercise is `primary` |
| `exercise_relations` | Easier and harder variations, and alternatives |
| `exercise_favorites` | Each user's saved exercises |
| `exercise_views` | Each user's most recent view of an exercise |

## Tables (Phase 3)

| Table | Purpose |
|---|---|
| `coaches` | One row per coach. The key is the muscle category, so there can only be five. Holds instructions, response rules, retrieval limits, provider, model and the on/off switch |
| `coach_knowledge` | Knowledge notes with keywords; a note belongs to one coach or to all |
| `coach_avatar_choices` | Each member's chosen avatar per coach |
| `coach_conversations` | A conversation between one member and one coach |
| `coach_messages` | Messages, each marked with its source: user, demo, live, safety or routing |
| `ai_usage` | One row per coach reply: provider, model, tokens, estimated cost, errors |

## Tables (Phase 4)

| Table | Purpose |
|---|---|
| `training_profiles` | Questionnaire answers that are not part of the basic profile: session length, location, equipment, preferences, limitations |
| `workout_plans`, `workout_plan_days`, `workout_plan_exercises` | A member's plans: days, exercise order, sets, repetition range and rest. A plan stores the explanation of why it was generated |
| `workout_sessions`, `workout_session_exercises`, `workout_sets` | Logged workouts: one row per set with weight and repetitions. An exercise that appears in a logged workout cannot be deleted from the library |
| `body_measurements` | One row per member per day: weight and five measurements |
| `nutrition_profiles` | Sex (optional), activity level, goal, dietary preference, allergens |
| `foods` | Shared foods (USDA or added by an administrator) and members' private foods. Values are per 100 g. USDA rows keep their FoodData Central id |
| `food_log_entries` | The diary. Each entry stores its own copy of the calories and macronutrients, so later edits to a food do not rewrite history |
| `recipes`, `recipe_ingredients` | Recipes and their ingredients by weight; nutrition is calculated, not stored |
| `meal_plans`, `meal_plan_items` | A member's meal plans: day, meal, recipe and servings |

Every member-owned table is removed with the account.

AI settings (master switch, budget, limits, safety rules) are stored in `system_settings` under keys starting with `ai.`. No API key is ever stored in the database.

## Tables (Phase 5)

| Table | Purpose |
|---|---|
| `research_articles` | One study or article: bibliographic details, DOI and links, research type, topics, muscle groups, tags, summary, findings, limitations, implications, draft/published status, review status |
| `research_references` | Extra references listed on an article |
| `research_article_exercises` | Links between articles and exercises |
| `research_bookmarks` | A member's saved articles (private) |
| `supplements` | Supplement guide entries |
| `supplement_articles` | Links between a supplement entry and the research it rests on |

## Starter content

The muscles, equipment and exercises live in `apps/web/src/server/library/seed/`; the five coach configurations and their knowledge notes live in `apps/web/src/server/ai/seed.ts`; the USDA foods and the recipes live in `apps/web/src/server/nutrition/seed/`; the research articles and supplement entries live in `apps/web/src/server/research/seed/`. Each study's bibliographic record in `bibliography.json` was taken from Crossref and PubMed; to add a study to the seed, add its record there from those sources and never type one from memory (or add it in Admin → Research, which requires a DOI or source link). A new embedded database loads them automatically. `npm run db:seed` adds anything missing and never overwrites or deletes; note that it re-adds starter exercises you deleted in the admin area.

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
