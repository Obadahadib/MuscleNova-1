import type { Metadata } from "next";
import { deleteCustomFoodAction, logFoodAction } from "@/app/actions/nutrition";
import { FoodForm, emptyFood } from "@/components/forms/nutrition-forms";
import { NutritionTabs } from "@/components/nutrition/parts";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Badge, EmptyState } from "@/components/ui/feedback";
import { Notices, smallBox } from "@/components/ui/notices";
import { MEALS, MEAL_LABELS, USDA_CITATION, type Meal } from "@/lib/nutrition";
import { isoDate, longDate } from "@/lib/training";
import { requireUser } from "@/server/auth/session";
import type { Food } from "@/server/db/schema";
import { foodDatabaseSize, listCustomFoods, searchFoods } from "@/server/nutrition/foods";
import { cleanDate, recentFoods } from "@/server/nutrition/log";

export const metadata: Metadata = { title: "Foods" };

const v = (n: number | null, unit = "g") => (n === null ? "not reported" : `${Math.round(n * 10) / 10} ${unit}`);

function sourceLabel(f: Food): string {
  if (f.source === "usda") return `USDA FoodData Central, ${f.dataset === "sr_legacy" ? "SR Legacy" : "Foundation Foods"}, record ${f.fdcId}`;
  return f.source === "custom" ? "Your own food. Values entered by you." : "Added by the MuscleNova administrator.";
}

function LogForm({ food, date, meal, q, grams }: { food: { id: string; name: string }; date: string; meal: Meal; q: string; grams: number }) {
  return (
    <form action={logFoodAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="foodId" value={food.id} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="q" value={q} />
      <input name="grams" type="text" inputMode="decimal" defaultValue={Math.round(grams)} aria-label={`Grams of ${food.name}`} className={`${smallBox} w-20 text-right`} />
      <span className="text-xs text-navy-soft">g</span>
      <select name="meal" defaultValue={meal} aria-label="Meal" className={`${smallBox} w-32`}>
        {MEALS.map((m) => (
          <option key={m} value={m}>
            {MEAL_LABELS[m]}
          </option>
        ))}
      </select>
      <Button size="sm">Log</Button>
    </form>
  );
}

export default async function FoodsPage({ searchParams }: { searchParams: Promise<{ q?: string; date?: string; meal?: string; notice?: string; error?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 80);
  const date = cleanDate(sp.date);
  const meal = (MEALS as readonly string[]).includes(sp.meal ?? "") ? (sp.meal as Meal) : "breakfast";
  const [results, recent, custom, size] = await Promise.all([searchFoods(user.id, q), recentFoods(user.id), listCustomFoods(user.id), foodDatabaseSize()]);

  return (
    <>
      <PageHeader title="Foods" description={`Search ${size} foods and log them to your diary. Logging to ${date === isoDate(new Date()) ? "today" : longDate(date)}.`} />
      <NutritionTabs current="/app/nutrition/foods" />
      <Notices notice={sp.notice} error={sp.error} />

      <form method="get" className="mb-5 flex gap-2" role="search">
        <input type="hidden" name="date" value={date} />
        <input type="hidden" name="meal" value={meal} />
        <input name="q" type="search" defaultValue={q} placeholder="Search foods, for example “chicken breast” or “oats”" aria-label="Search foods" className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-navy" />
        <Button>Search</Button>
      </form>

      {q && results.length === 0 ? (
        <EmptyState title={`No foods match “${q}”`}>Try fewer or different words, or create your own food below.</EmptyState>
      ) : null}

      {results.length ? (
        <Card className="mb-5">
          <CardTitle>
            {results.length} {results.length === 1 ? "result" : "results"}
          </CardTitle>
          <ul className="mt-3 divide-y divide-line">
            {results.map((f) => (
              <li key={f.id} className="py-3">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-navy">
                      {f.name} {f.source === "custom" ? <Badge tone="info">Your food</Badge> : null}
                    </p>
                    <p className="text-sm text-navy-soft">
                      Per 100 g: <strong className="text-navy">{Math.round(f.kcal)} kcal</strong> · protein {v(f.proteinG)} · carbohydrate {v(f.carbsG)} · fat {v(f.fatG)}
                    </p>
                  </div>
                  <LogForm food={f} date={date} meal={meal} q={q} grams={f.servingGrams} />
                </div>
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs font-semibold text-electric-deep">More nutrients and source</summary>
                  <p className="mt-1 text-xs text-navy-soft">
                    Per 100 g: fibre {v(f.fiberG)} · calcium {v(f.micros.calciumMg ?? null, "mg")} · iron {v(f.micros.ironMg ?? null, "mg")} · potassium {v(f.micros.potassiumMg ?? null, "mg")} · sodium {v(f.micros.sodiumMg ?? null, "mg")} · vitamin C{" "}
                    {v(f.micros.vitaminCMg ?? null, "mg")}. Usual serving: {f.servingLabel}.
                  </p>
                  <p className="mt-1 text-xs text-navy-soft">Source: {sourceLabel(f)}</p>
                </details>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle>Recently logged</CardTitle>
          {recent.length === 0 ? (
            <p className="mt-2 text-sm text-navy-soft">Foods you log appear here for quick reuse.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {recent.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="min-w-0 flex-1 text-sm font-semibold text-navy">{f.name}</span>
                  <LogForm food={f} date={date} meal={meal} q={q} grams={f.grams} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardTitle>Your own foods</CardTitle>
          <p className="mt-1 text-sm text-navy-soft">For anything the database does not have. Only you can see and log these.</p>
          {custom.length ? (
            <ul className="mt-3 divide-y divide-line">
              {custom.map((f) => (
                <li key={f.id} className="py-2.5">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="font-semibold text-navy">{f.name}</span>
                      <span className="text-navy-soft">
                        {Math.round(f.kcal)} kcal per 100 g · <span className="font-semibold text-electric-deep">Edit</span>
                      </span>
                    </summary>
                    <div className="mt-3 rounded-xl bg-mist p-4">
                      <FoodForm scope="custom" values={{ id: f.id, name: f.name, servingGrams: String(f.servingGrams), servingLabel: f.servingLabel, kcal: String(f.kcal), proteinG: String(f.proteinG ?? 0), carbsG: String(f.carbsG ?? 0), fatG: String(f.fatG ?? 0), fiberG: f.fiberG === null ? "" : String(f.fiberG) }} />
                      <form action={deleteCustomFoodAction} className="mt-3 border-t border-line pt-3">
                        <input type="hidden" name="id" value={f.id} />
                        <Button size="sm" variant="secondary">
                          Delete this food
                        </Button>
                      </form>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          ) : null}
          <details className="mt-3" open={custom.length === 0 && Boolean(q) && results.length === 0}>
            <summary className="cursor-pointer text-sm font-semibold text-electric-deep">Create a food</summary>
            <div className="mt-3">
              <FoodForm scope="custom" values={{ ...emptyFood, name: results.length === 0 ? q : "" }} context={{ date, meal }} />
            </div>
          </details>
        </Card>
      </div>

      <p className="mt-6 text-xs text-navy-soft">
        Food data: {USDA_CITATION} USDA data is in the public domain. Values are per 100 g of the food as described; “not reported” means the source record has no value, and it is counted as zero in your totals.
      </p>
    </>
  );
}
