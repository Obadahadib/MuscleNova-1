import type { Metadata } from "next";
import Link from "next/link";
import { RecipeForm } from "@/components/forms/nutrition-forms";
import { Card, PageHeader } from "@/components/ui/card";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: "New recipe" };

export default async function NewRecipePage() {
  await requireAdmin();
  return (
    <>
      <p className="mb-2 text-sm text-navy-soft">
        <Link href="/admin/nutrition/recipes" className="font-semibold text-electric-deep hover:underline">
          Recipes
        </Link>{" "}
        / New
      </p>
      <PageHeader title="New recipe" description="The recipe is saved as a draft. You add its ingredients on the next screen, then publish it." />
      <Card>
        <RecipeForm values={{ name: "", slug: "", description: "", mealType: "lunch", servings: "1", prepMinutes: "15", instructions: "", diets: [], allergens: [] }} />
      </Card>
    </>
  );
}
