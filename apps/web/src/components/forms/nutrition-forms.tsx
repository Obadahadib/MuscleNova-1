"use client";

import { useActionForm } from "./use-action-form";
import { saveCustomFoodAction, saveNutritionProfileAction, saveRecipeAction, saveSharedFoodAction } from "@/app/actions/nutrition";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { checkbox } from "@/components/ui/notices";
import { SubmitButton } from "@/components/ui/submit-button";
import { ACTIVITY_LABELS, ACTIVITY_LEVELS, ALLERGENS, ALLERGEN_LABELS, DIETS, DIET_LABELS, MEALS, MEAL_LABELS, NUTRITION_GOALS, NUTRITION_GOAL_LABELS } from "@/lib/nutrition";
import { FormMessage } from "./form-shell";

export type NutritionProfileValues = { sex: string; activityLevel: string; goal: string; diet: string; allergens: string[] };

function Checks({ name, options, selected }: { name: string; options: { value: string; label: string }[]; selected: string[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3">
      {options.map((o) => (
        <label key={o.value} className="flex items-center gap-2.5 text-sm text-navy">
          <input type="checkbox" name={name} value={o.value} defaultChecked={selected.includes(o.value)} className={checkbox} />
          {o.label}
        </label>
      ))}
    </div>
  );
}

export function NutritionProfileForm({ values }: { values: NutritionProfileValues }) {
  const { state, pending, formProps } = useActionForm(saveNutritionProfileAction);
  const f = state?.fields;
  return (
    <form {...formProps} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField label="Sex (used by the energy equation)" name="sex" defaultValue={values.sex} error={f?.sex} hint="Optional. If you prefer not to say, the estimate uses the average of the two formulas.">
          <option value="">Prefer not to say</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
        </SelectField>
        <SelectField label="Daily activity outside training" name="activityLevel" defaultValue={values.activityLevel} error={f?.activityLevel}>
          {ACTIVITY_LEVELS.map((a) => (
            <option key={a} value={a}>
              {ACTIVITY_LABELS[a]}
            </option>
          ))}
        </SelectField>
        <SelectField label="Nutrition goal" name="goal" defaultValue={values.goal} error={f?.goal}>
          {NUTRITION_GOALS.map((g) => (
            <option key={g} value={g}>
              {NUTRITION_GOAL_LABELS[g]}
            </option>
          ))}
        </SelectField>
        <SelectField label="Dietary preference" name="diet" defaultValue={values.diet} error={f?.diet}>
          {DIETS.map((d) => (
            <option key={d} value={d}>
              {DIET_LABELS[d]}
            </option>
          ))}
        </SelectField>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold text-navy">Allergies and intolerances</p>
        <p className="mb-3 text-xs text-navy-soft">Recipes tagged with these are left out of your meal plans. Tags cover common allergens only and packaged foods vary, so always check labels yourself.</p>
        <Checks name="allergens" options={ALLERGENS.map((a) => ({ value: a, label: ALLERGEN_LABELS[a] }))} selected={values.allergens} />
        {f?.allergens ? <p className="mt-1.5 text-sm text-danger">{f.allergens}</p> : null}
      </div>
      <SubmitButton pending={pending} pendingLabel="Saving…">
        Save nutrition profile
      </SubmitButton>
    </form>
  );
}

export type FoodValues = { id?: string; name: string; servingGrams: string; servingLabel: string; kcal: string; proteinG: string; carbsG: string; fatG: string; fiberG: string };
export const emptyFood: FoodValues = { name: "", servingGrams: "100", servingLabel: "", kcal: "", proteinG: "", carbsG: "", fatG: "", fiberG: "" };

/** One form for a member's custom food and for the administrator's shared foods. */
export function FoodForm({ values, scope, context }: { values: FoodValues; scope: "custom" | "shared"; context?: { date: string; meal: string } }) {
  const { state, pending, formProps } = useActionForm(scope === "shared" ? saveSharedFoodAction : saveCustomFoodAction);
  const f = state?.fields;
  const n = { type: "text", inputMode: "decimal" } as const;
  const key = values.id ?? "new";
  return (
    <form {...formProps} className="space-y-4" noValidate>
      <FormMessage state={state} />
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      {context ? (
        <>
          <input type="hidden" name="date" value={context.date} />
          <input type="hidden" name="meal" value={context.meal} />
        </>
      ) : null}
      <Field label="Food name" name="name" id={`name-${key}`} defaultValue={values.name} maxLength={120} required error={f?.name} />
      <p className="text-xs font-semibold text-navy-soft">Nutrition per 100 g, as printed on most labels</p>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Calories (kcal)" name="kcal" id={`kcal-${key}`} {...n} defaultValue={values.kcal} required error={f?.kcal} />
        <Field label="Protein (g)" name="proteinG" id={`proteinG-${key}`} {...n} defaultValue={values.proteinG} required error={f?.proteinG} />
        <Field label="Carbohydrate (g)" name="carbsG" id={`carbsG-${key}`} {...n} defaultValue={values.carbsG} required error={f?.carbsG} />
        <Field label="Fat (g)" name="fatG" id={`fatG-${key}`} {...n} defaultValue={values.fatG} required error={f?.fatG} />
        <Field label="Fibre (g)" name="fiberG" id={`fiberG-${key}`} {...n} defaultValue={values.fiberG} error={f?.fiberG} hint="Optional" />
      </div>
      <div className="grid gap-4">
        <Field label="Usual serving (g)" name="servingGrams" id={`servingGrams-${key}`} {...n} defaultValue={values.servingGrams} required error={f?.servingGrams} />
        <Field label="Serving description" name="servingLabel" id={`servingLabel-${key}`} defaultValue={values.servingLabel} maxLength={40} error={f?.servingLabel} hint="Optional, such as “1 bar” or “1 cup”." />
      </div>
      <SubmitButton pending={pending} pendingLabel="Saving…" size="sm">
        {values.id ? "Save food" : scope === "shared" ? "Add to shared database" : "Create food"}
      </SubmitButton>
    </form>
  );
}

export type RecipeValues = { id?: string; name: string; slug: string; description: string; mealType: string; servings: string; prepMinutes: string; instructions: string; diets: string[]; allergens: string[] };

export function RecipeForm({ values }: { values: RecipeValues }) {
  const { state, pending, formProps } = useActionForm(saveRecipeAction);
  const f = state?.fields;
  return (
    <form {...formProps} className="space-y-5" noValidate>
      <FormMessage state={state} />
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" name="name" defaultValue={values.name} maxLength={80} required error={f?.name} />
        <Field label="Web address" name="slug" defaultValue={values.slug} maxLength={80} required error={f?.slug} hint="Lowercase letters, numbers and hyphens, such as rice-and-beans." />
      </div>
      <TextAreaField label="Description" name="description" defaultValue={values.description} maxLength={300} required error={f?.description} />
      <div className="grid gap-5 sm:grid-cols-3">
        <SelectField label="Meal" name="mealType" defaultValue={values.mealType} error={f?.mealType}>
          {MEALS.map((m) => (
            <option key={m} value={m}>
              {MEAL_LABELS[m]}
            </option>
          ))}
        </SelectField>
        <Field label="Servings" name="servings" type="number" min={1} max={12} defaultValue={values.servings} required error={f?.servings} />
        <Field label="Time (minutes)" name="prepMinutes" type="number" min={1} max={600} defaultValue={values.prepMinutes} required error={f?.prepMinutes} />
      </div>
      <TextAreaField label="Preparation steps" name="instructions" defaultValue={values.instructions} rows={7} required error={f?.instructions} hint="One step per line." />
      <div>
        <p className="mb-2 text-sm font-semibold text-navy">Suitable for</p>
        <Checks name="diets" options={[{ value: "pescatarian", label: "Pescatarian" }, { value: "vegetarian", label: "Vegetarian" }, { value: "vegan", label: "Vegan" }]} selected={values.diets} />
        <p className="mt-1.5 text-xs text-navy-soft">Tick every diet the recipe fits: a vegan recipe is also vegetarian and pescatarian.</p>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold text-navy">Contains these allergens</p>
        <Checks name="allergens" options={ALLERGENS.map((a) => ({ value: a, label: ALLERGEN_LABELS[a] }))} selected={values.allergens} />
      </div>
      <SubmitButton pending={pending} pendingLabel="Saving…">
        {values.id ? "Save recipe" : "Create recipe"}
      </SubmitButton>
    </form>
  );
}
