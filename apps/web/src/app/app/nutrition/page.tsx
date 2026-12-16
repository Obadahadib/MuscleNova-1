import type { Metadata } from "next";
import Link from "next/link";
import { deleteEntryAction, updateEntryAction } from "@/app/actions/nutrition";
import { BarChart, Meter } from "@/components/charts/charts";
import { EstimateNote, MacroLine, NutritionTabs } from "@/components/nutrition/parts";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { Notices, smallBox } from "@/components/ui/notices";
import { MEAL_LABELS } from "@/lib/nutrition";
import { isoDate, longDate, shortDate } from "@/lib/training";
import { requireUser } from "@/server/auth/session";
import { cleanDate, getDay, history } from "@/server/nutrition/log";
import { getTargets } from "@/server/nutrition/profile";

export const metadata: Metadata = { title: "Nutrition" };

const shift = (date: string, days: number) => isoDate(new Date(new Date(date + "T00:00:00Z").getTime() + days * 24 * 3600 * 1000));

export default async function NutritionPage({ searchParams }: { searchParams: Promise<{ date?: string; notice?: string; error?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = isoDate(new Date());
  const date = cleanDate(sp.date);
  const [day, state, past] = await Promise.all([getDay(user.id, date), getTargets(user.id), history(user.id, 14)]);
  const t = state.ready ? state.targets : null;

  return (
    <>
      <PageHeader title="Nutrition" description="Log what you eat and compare it with your daily targets." />
      <NutritionTabs current="/app/nutrition" />
      <Notices notice={sp.notice} error={sp.error} />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-navy">{date === today ? "Today" : longDate(date)}</h2>
        <div className="flex gap-2">
          <ButtonLink href={`/app/nutrition?date=${shift(date, -1)}`} variant="secondary" size="sm">
            ← Previous day
          </ButtonLink>
          {date !== today ? (
            <ButtonLink href="/app/nutrition" variant="secondary" size="sm">
              Today
            </ButtonLink>
          ) : null}
          {date < today ? (
            <ButtonLink href={`/app/nutrition?date=${shift(date, 1)}`} variant="secondary" size="sm">
              Next day →
            </ButtonLink>
          ) : null}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {day.meals.map(({ meal, items, totals }) => (
            <Card key={meal}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>{MEAL_LABELS[meal]}</CardTitle>
                  {items.length ? <MacroLine m={totals} /> : <span className="text-sm text-navy-soft">Nothing logged.</span>}
                </div>
                <ButtonLink href={`/app/nutrition/foods?date=${date}&meal=${meal}`} size="sm" variant="secondary">
                  Add food
                </ButtonLink>
              </div>
              {items.length ? (
                <ul className="mt-3 divide-y divide-line">
                  {items.map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-navy">{i.foodName}</p>
                        <p className="text-xs text-navy-soft">
                          {Math.round(i.kcal)} kcal · {Math.round(i.proteinG)} g protein · {Math.round(i.carbsG)} g carbohydrate · {Math.round(i.fatG)} g fat
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <form action={updateEntryAction} className="flex items-center gap-1.5">
                          <input type="hidden" name="id" value={i.id} />
                          <input type="hidden" name="date" value={date} />
                          <input name="grams" type="text" inputMode="decimal" defaultValue={Math.round(i.grams)} aria-label={`Grams of ${i.foodName}`} className={`${smallBox} w-20 text-right`} />
                          <span className="text-xs text-navy-soft">g</span>
                          <Button size="sm" variant="secondary">
                            Update
                          </Button>
                        </form>
                        <form action={deleteEntryAction}>
                          <input type="hidden" name="id" value={i.id} />
                          <input type="hidden" name="date" value={date} />
                          <button className="text-xs font-semibold text-danger hover:underline" aria-label={`Remove ${i.foodName}`}>
                            Remove
                          </button>
                        </form>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </Card>
          ))}
        </div>

        <div className="space-y-5">
          <Card>
            <CardTitle>{date === today ? "Today so far" : "Day total"}</CardTitle>
            <div className="mt-4 space-y-4">
              <Meter label="Calories" value={day.totals.kcal} target={t?.kcal ?? null} unit="kcal" />
              <Meter label="Protein" value={day.totals.proteinG} target={t?.proteinG ?? null} unit="g" />
              <Meter label="Carbohydrate" value={day.totals.carbsG} target={t?.carbsG ?? null} unit="g" />
              <Meter label="Fat" value={day.totals.fatG} target={t?.fatG ?? null} unit="g" />
              <Meter label="Fibre" value={day.totals.fiberG} target={t?.fiberG ?? null} unit="g" />
            </div>
            {t ? (
              <p className="mt-4 text-sm text-navy">
                Water: about <strong>{t.waterLitres} litres</strong> a day as general guidance; more in heat or with heavy sweating.
              </p>
            ) : (
              <div className="mt-4">
                <Alert tone="info">
                  Targets need your {state.ready ? "" : state.missing.join(", ")}.{" "}
                  <Link href="/app/nutrition/profile" className="font-semibold underline">
                    Set up targets
                  </Link>
                </Alert>
              </div>
            )}
            <div className="mt-4">
              <EstimateNote />
            </div>
          </Card>
          <Card>
            <CardTitle>Calories, last 14 days</CardTitle>
            <div className="mt-3">
              <BarChart
                title="Calories logged per day over the last 14 days"
                unit="kcal"
                labelHeading="Day"
                valueHeading="Calories"
                data={past.map((p) => ({ label: shortDate(p.date), value: Math.round(p.kcal), detail: `${longDate(p.date)} · ${Math.round(p.proteinG)} g protein` }))}
                target={t ? { value: t.kcal, label: "Target" } : undefined}
              />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
