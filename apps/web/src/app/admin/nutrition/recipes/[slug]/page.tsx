import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addIngredientAction, deleteRecipeAction, removeIngredientAction, setRecipeStatusAction } from "@/app/actions/nutrition";
import { RecipeForm } from "@/components/forms/nutrition-forms";
import { MacroTiles } from "@/components/nutrition/parts";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/feedback";
import { Notices, checkbox, smallInput } from "@/components/ui/notices";
import { requireAdmin } from "@/server/auth/session";
import { listSharedFoods } from "@/server/nutrition/admin";
import { getRecipe } from "@/server/nutrition/recipes";

export const metadata: Metadata = { title: "Edit recipe" };

export default async function AdminRecipePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ notice?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const [{ slug }, sp, foods] = await Promise.all([params, searchParams, listSharedFoods(admin, "", 2000)]);
  const recipe = await getRecipe(slug, { includeDrafts: true });
  if (!recipe) notFound();
  const used = recipe.ingredients.map((i) => i.foodId);
  const published = recipe.status === "published";
  return (
    <>
      <p className="mb-2 text-sm text-navy-soft">
        <Link href="/admin/nutrition/recipes" className="font-semibold text-electric-deep hover:underline">
          Recipes
        </Link>{" "}
        / {recipe.name}
      </p>
      <PageHeader
        title={recipe.name}
        description={published ? "Published: members can see this recipe." : "Draft: only administrators can see this recipe."}
        action={
          <div className="flex items-center gap-2">
            <Badge tone={published ? "success" : "warn"}>{published ? "Published" : "Draft"}</Badge>
            <form action={setRecipeStatusAction}>
              <input type="hidden" name="id" value={recipe.id} />
              <input type="hidden" name="slug" value={recipe.slug} />
              <input type="hidden" name="back" value="recipe" />
              <input type="hidden" name="status" value={published ? "draft" : "published"} />
              <Button size="sm">{published ? "Move to drafts" : "Publish"}</Button>
            </form>
          </div>
        }
      />
      <Notices notice={sp.notice} error={sp.error} />

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardTitle>Details</CardTitle>
          <div className="mt-4">
            <RecipeForm values={{ id: recipe.id, name: recipe.name, slug: recipe.slug, description: recipe.description, mealType: recipe.mealType, servings: String(recipe.servings), prepMinutes: String(recipe.prepMinutes), instructions: recipe.instructions.join("\n"), diets: recipe.diets, allergens: recipe.allergens }} />
          </div>
        </Card>
        <div className="space-y-5 lg:col-span-2">
          <Card id="ingredients" className="scroll-mt-6">
            <CardTitle>Ingredients</CardTitle>
            <p className="mt-1 text-xs text-navy-soft">Weights are for the whole recipe ({recipe.servings} {recipe.servings === 1 ? "serving" : "servings"}).</p>
            {recipe.ingredients.length === 0 ? <p className="mt-3 text-sm text-navy-soft">No ingredients yet.</p> : null}
            <ul className="mt-3 divide-y divide-line">
              {recipe.ingredients.map((i) => (
                <li key={i.foodId} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="font-semibold text-navy">{i.label}</span> · {Math.round(i.grams)} g
                    <span className="block text-xs text-navy-soft">
                      {i.foodName} · {Math.round(i.macros.kcal)} kcal
                    </span>
                  </span>
                  <form action={removeIngredientAction}>
                    <input type="hidden" name="recipeId" value={recipe.id} />
                    <input type="hidden" name="slug" value={recipe.slug} />
                    <input type="hidden" name="foodId" value={i.foodId} />
                    <button className="text-xs font-semibold text-danger hover:underline" aria-label={`Remove ${i.label}`}>
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ul>
            <form action={addIngredientAction} className="mt-3 space-y-2 border-t border-line pt-4">
              <input type="hidden" name="recipeId" value={recipe.id} />
              <input type="hidden" name="slug" value={recipe.slug} />
              <label className="block text-xs font-semibold text-navy-soft">
                Food from the shared database
                <select name="foodId" defaultValue="" required className={`${smallInput} mt-1`}>
                  <option value="">Choose a food…</option>
                  {foods
                    .filter((f) => !used.includes(f.id))
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                </select>
              </label>
              <div className="grid grid-cols-[1fr_6rem] gap-2">
                <label className="block text-xs font-semibold text-navy-soft">
                  Kitchen name
                  <input name="label" maxLength={80} required placeholder="Rolled oats" className={`${smallInput} mt-1`} />
                </label>
                <label className="block text-xs font-semibold text-navy-soft">
                  Grams
                  <input name="grams" type="text" inputMode="decimal" required className={`${smallInput} mt-1`} />
                </label>
              </div>
              <Button size="sm" variant="secondary">
                Add ingredient
              </Button>
            </form>
          </Card>
          <Card>
            <MacroTiles m={recipe.perServing} per="Calculated nutrition per serving" />
          </Card>
          <Card>
            <CardTitle>Delete recipe</CardTitle>
            <form action={deleteRecipeAction} className="mt-3 space-y-3">
              <input type="hidden" name="id" value={recipe.id} />
              <input type="hidden" name="slug" value={recipe.slug} />
              <label className="flex items-start gap-2.5 text-sm text-navy">
                <input type="checkbox" name="confirm" className={`${checkbox} mt-0.5`} />
                Delete this recipe permanently. It is also removed from members&apos; meal plans.
              </label>
              <Button size="sm" variant="danger">
                Delete recipe
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
