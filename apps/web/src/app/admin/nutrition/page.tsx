import type { Metadata } from "next";
import { deleteSharedFoodAction } from "@/app/actions/nutrition";
import { FoodForm, emptyFood } from "@/components/forms/nutrition-forms";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Badge, EmptyState } from "@/components/ui/feedback";
import { Notices, checkbox } from "@/components/ui/notices";
import { USDA_CITATION } from "@/lib/nutrition";
import { requireAdmin } from "@/server/auth/session";
import { listSharedFoods, nutritionOverview } from "@/server/nutrition/admin";

export const metadata: Metadata = { title: "Nutrition" };

export default async function AdminNutritionPage({ searchParams }: { searchParams: Promise<{ q?: string; notice?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 80);
  const [overview, foods] = await Promise.all([nutritionOverview(admin), listSharedFoods(admin, q)]);
  const stats: [string, number][] = [
    ["USDA foods", overview.foods.usda],
    ["Foods added by admin", overview.foods.admin],
    ["Members' own foods", overview.foods.custom],
    ["Published recipes", overview.recipes.published],
    ["Draft recipes", overview.recipes.drafts],
  ];
  return (
    <>
      <PageHeader title="Nutrition" description="The shared food database and the recipe collection." action={<ButtonLink href="/admin/nutrition/recipes" size="sm">Manage recipes</ButtonLink>} />
      <Notices notice={sp.notice} error={sp.error} />
      <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
            <dt className="text-xs font-semibold text-navy-soft">{k}</dt>
            <dd className="mt-1 text-2xl font-bold text-navy">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardTitle>Shared foods</CardTitle>
          <form method="get" className="mt-3 flex gap-2" role="search">
            <input name="q" type="search" defaultValue={q} placeholder="Search shared foods" aria-label="Search shared foods" className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-navy" />
            <Button variant="secondary">Search</Button>
          </form>
          {foods.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No foods match">Try different words, or add the food on the right.</EmptyState>
            </div>
          ) : (
            <>
              <p className="mt-3 text-xs text-navy-soft">{foods.length === 60 ? "Showing the first 60 matches in name order. Search to narrow the list." : `${foods.length} ${foods.length === 1 ? "food" : "foods"}.`} Values are per 100 g.</p>
              <ul className="mt-2 divide-y divide-line">
                {foods.map((f) => (
                  <li key={f.id} className="py-2.5">
                    <details>
                      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="font-semibold text-navy">
                          {f.name} {f.source === "admin" ? <Badge tone="info">Added by admin</Badge> : null}
                        </span>
                        <span className="text-navy-soft">
                          {Math.round(f.kcal)} kcal · <span className="font-semibold text-electric-deep">Edit</span>
                        </span>
                      </summary>
                      <div className="mt-3 rounded-xl bg-mist p-4">
                        {f.source === "usda" ? <p className="mb-3 text-xs text-navy-soft">USDA FoodData Central record {f.fdcId}. Editing changes MuscleNova&apos;s copy, so it will no longer match the source exactly.</p> : null}
                        <FoodForm scope="shared" values={{ id: f.id, name: f.name, servingGrams: String(f.servingGrams), servingLabel: f.servingLabel, kcal: String(f.kcal), proteinG: String(f.proteinG ?? 0), carbsG: String(f.carbsG ?? 0), fatG: String(f.fatG ?? 0), fiberG: f.fiberG === null ? "" : String(f.fiberG) }} />
                        <form action={deleteSharedFoodAction} className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
                          <input type="hidden" name="id" value={f.id} />
                          <input type="hidden" name="q" value={q} />
                          <label className="flex items-center gap-2 text-sm text-navy">
                            <input type="checkbox" name="confirm" className={checkbox} />
                            Delete this food. Members&apos; diary entries keep their saved values.
                          </label>
                          <Button size="sm" variant="danger">
                            Delete
                          </Button>
                        </form>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
        <div className="space-y-5">
          <Card>
            <CardTitle>Add a food</CardTitle>
            <p className="mb-3 mt-1 text-sm text-navy-soft">Every member can find and log it. Enter values from a source you can stand behind, such as the product label.</p>
            <FoodForm scope="shared" values={emptyFood} />
          </Card>
          <Card>
            <CardTitle>Data source</CardTitle>
            <p className="mt-2 text-xs text-navy-soft">{USDA_CITATION} Public domain. Foods you add are marked “Added by the MuscleNova administrator” for members.</p>
          </Card>
        </div>
      </div>
    </>
  );
}
