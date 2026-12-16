import type { Metadata } from "next";
import Link from "next/link";
import { setRecipeStatusAction } from "@/app/actions/nutrition";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/feedback";
import { Notices } from "@/components/ui/notices";
import { MEAL_LABELS, type Meal } from "@/lib/nutrition";
import { requireAdmin } from "@/server/auth/session";
import { listRecipes } from "@/server/nutrition/recipes";

export const metadata: Metadata = { title: "Recipes" };

export default async function AdminRecipesPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  await requireAdmin();
  const [sp, recipes] = await Promise.all([searchParams, listRecipes({}, { includeDrafts: true })]);
  return (
    <>
      <p className="mb-2 text-sm text-navy-soft">
        <Link href="/admin/nutrition" className="font-semibold text-electric-deep hover:underline">
          Nutrition
        </Link>{" "}
        / Recipes
      </p>
      <PageHeader title="Recipes" description="Members see published recipes only. Nutrition is calculated from each recipe's ingredients." action={<ButtonLink href="/admin/nutrition/recipes/new" size="sm">New recipe</ButtonLink>} />
      <Notices notice={sp.notice} error={sp.error} />
      <Card>
        <ul className="divide-y divide-line">
          {recipes.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <Link href={`/admin/nutrition/recipes/${r.slug}`} className="font-semibold text-navy hover:text-electric-deep">
                  {r.name}
                </Link>{" "}
                <Badge tone={r.status === "published" ? "success" : "warn"}>{r.status === "published" ? "Published" : "Draft"}</Badge>
                <p className="text-sm text-navy-soft">
                  {MEAL_LABELS[r.mealType as Meal]} · {r.ingredients.length} {r.ingredients.length === 1 ? "ingredient" : "ingredients"} · {Math.round(r.perServing.kcal)} kcal per serving
                </p>
              </div>
              <form action={setRecipeStatusAction}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="slug" value={r.slug} />
                <input type="hidden" name="status" value={r.status === "published" ? "draft" : "published"} />
                <Button size="sm" variant="secondary">
                  {r.status === "published" ? "Move to drafts" : "Publish"}
                </Button>
              </form>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
