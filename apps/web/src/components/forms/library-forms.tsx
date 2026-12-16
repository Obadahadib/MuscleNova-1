"use client";

import { saveExerciseAction, updateMuscleAction } from "@/app/actions/library";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { CATEGORY_SLUGS, DIFFICULTIES, EXERCISE_TYPES, labels, MECHANICS, MOVEMENT_PATTERNS, TRAINING_GOALS } from "@/server/library/taxonomy";
import { FormMessage } from "./form-shell";
import { useActionForm } from "./use-action-form";

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export type ExerciseFormValues = {
  id: string | null;
  name: string;
  slug: string;
  description: string;
  categorySlug: string;
  primaryMuscleId: string;
  secondaryMuscleIds: string[];
  equipmentSlug: string;
  difficulty: string;
  exerciseType: string;
  mechanics: string;
  movementPattern: string;
  goals: string[];
  startingPosition: string;
  execution: string;
  breathing: string;
  recommendedSets: string;
  recommendedReps: string;
  restInterval: string;
  commonMistakes: string;
  safety: string;
  easierIds: string[];
  harderIds: string[];
  alternativeIds: string[];
  status: string;
};

type MuscleOption = { id: string; name: string; categorySlug: string; parentId: string | null };
type Option = { id: string; name: string };

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
      <legend className="px-1 font-display text-base font-bold text-navy">{title}</legend>
      <div className="mt-2 space-y-5">{children}</div>
    </fieldset>
  );
}

function MultiSelect({ label, name, options, selected, error }: { label: string; name: string; options: Option[]; selected: string[]; error?: string }) {
  return (
    <SelectField label={label} name={name} multiple defaultValue={selected} error={error} className="!h-40 py-2" hint="Hold Ctrl (Cmd on Mac) to choose several, or to clear a choice.">
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </SelectField>
  );
}

export function ExerciseForm({
  values,
  muscles,
  equipment,
  exercises,
}: {
  values: ExerciseFormValues;
  muscles: MuscleOption[];
  equipment: { slug: string; name: string }[];
  exercises: Option[];
}) {
  const { state, pending, formProps } = useActionForm(saveExerciseAction);
  const f = state?.fields ?? {};
  const others = exercises.filter((e) => e.id !== values.id);

  return (
    <form {...formProps} className="space-y-6" noValidate>
      <FormMessage state={state} />
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}

      <Group title="Basics">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" name="name" defaultValue={values.name} required error={f.name} />
          <Field label="Web address" name="slug" defaultValue={values.slug} error={f.slug} hint="Leave empty to create it from the name." />
        </div>
        <TextAreaField label="Description" name="description" defaultValue={values.description} required error={f.description} />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <SelectField label="Equipment" name="equipmentSlug" defaultValue={values.equipmentSlug} error={f.equipmentSlug}>
            <option value="">Choose…</option>
            {equipment.map((e) => (
              <option key={e.slug} value={e.slug}>
                {e.name}
              </option>
            ))}
          </SelectField>
          <SelectField label="Difficulty" name="difficulty" defaultValue={values.difficulty} error={f.difficulty}>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {labels.difficulty[d]}
              </option>
            ))}
          </SelectField>
          <SelectField label="Exercise type" name="exerciseType" defaultValue={values.exerciseType} error={f.exerciseType}>
            {EXERCISE_TYPES.map((t) => (
              <option key={t} value={t}>
                {labels.exerciseType[t]}
              </option>
            ))}
          </SelectField>
          <SelectField label="Compound or isolation" name="mechanics" defaultValue={values.mechanics} error={f.mechanics}>
            {MECHANICS.map((m) => (
              <option key={m} value={m}>
                {labels.mechanics[m]}
              </option>
            ))}
          </SelectField>
          <SelectField label="Movement pattern" name="movementPattern" defaultValue={values.movementPattern} error={f.movementPattern}>
            {MOVEMENT_PATTERNS.map((p) => (
              <option key={p} value={p}>
                {labels.pattern(p)}
              </option>
            ))}
          </SelectField>
          <SelectField label="Status" name="status" defaultValue={values.status} error={f.status} hint="Drafts are hidden from users.">
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </SelectField>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold text-navy">Training goals</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {TRAINING_GOALS.map((g) => (
              <label key={g} className="flex items-center gap-2 text-sm text-navy">
                <input type="checkbox" name="goals" value={g} defaultChecked={values.goals.includes(g)} className="size-4 accent-electric" />
                {labels.goal[g]}
              </label>
            ))}
          </div>
          {f.goals ? <p className="mt-1.5 text-sm text-danger">{f.goals}</p> : null}
        </div>
      </Group>

      <Group title="Muscles">
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField label="Muscle category" name="categorySlug" defaultValue={values.categorySlug} error={f.categorySlug}>
            {CATEGORY_SLUGS.map((c) => (
              <option key={c} value={c}>
                {cap(c)}
              </option>
            ))}
          </SelectField>
          <SelectField label="Primary muscle" name="primaryMuscleId" defaultValue={values.primaryMuscleId} error={f.primaryMuscleId} hint="Must belong to the chosen category.">
            <option value="">Choose…</option>
            {CATEGORY_SLUGS.map((c) => (
              <optgroup key={c} label={cap(c)}>
                {muscles
                  .filter((m) => m.categorySlug === c)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.parentId ? "– " : ""}
                      {m.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </SelectField>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold text-navy">Secondary muscles</p>
          <div className="grid max-h-64 gap-4 overflow-y-auto rounded-xl border border-line bg-canvas p-4 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORY_SLUGS.map((c) => (
              <div key={c}>
                <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-electric">{c}</p>
                {muscles
                  .filter((m) => m.categorySlug === c)
                  .map((m) => (
                    <label key={m.id} className={`flex items-center gap-2 py-0.5 text-sm text-navy ${m.parentId ? "pl-4" : ""}`}>
                      <input type="checkbox" name="secondaryMuscleIds" value={m.id} defaultChecked={values.secondaryMuscleIds.includes(m.id)} className="size-4 accent-electric" />
                      {m.name}
                    </label>
                  ))}
              </div>
            ))}
          </div>
          {f.secondaryMuscleIds ? <p className="mt-1.5 text-sm text-danger">{f.secondaryMuscleIds}</p> : null}
        </div>
      </Group>

      <Group title="Technique">
        <TextAreaField label="Starting position" name="startingPosition" defaultValue={values.startingPosition} required error={f.startingPosition} />
        <TextAreaField label="Execution steps" name="execution" defaultValue={values.execution} required error={f.execution} hint="One step per line, in order." className="min-h-36" />
        <Field label="Breathing" name="breathing" defaultValue={values.breathing} required error={f.breathing} />
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Recommended sets" name="recommendedSets" defaultValue={values.recommendedSets} required error={f.recommendedSets} placeholder="3–4" />
          <Field label="Recommended repetitions" name="recommendedReps" defaultValue={values.recommendedReps} required error={f.recommendedReps} placeholder="8–12" />
          <Field label="Rest interval" name="restInterval" defaultValue={values.restInterval} required error={f.restInterval} placeholder="60–90 seconds" />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextAreaField label="Common mistakes" name="commonMistakes" defaultValue={values.commonMistakes} error={f.commonMistakes} hint="One per line." className="min-h-28" />
          <TextAreaField label="Safety considerations" name="safety" defaultValue={values.safety} error={f.safety} hint="One per line." className="min-h-28" />
        </div>
      </Group>

      <Group title="Variations and alternatives">
        <div className="grid gap-5 lg:grid-cols-3">
          <MultiSelect label="Easier variations" name="easierIds" options={others} selected={values.easierIds} error={f.easierIds} />
          <MultiSelect label="More advanced variations" name="harderIds" options={others} selected={values.harderIds} error={f.harderIds} />
          <MultiSelect label="Alternative exercises" name="alternativeIds" options={others} selected={values.alternativeIds} error={f.alternativeIds} />
        </div>
      </Group>

      <div className="flex items-center gap-3">
        <SubmitButton pending={pending} pendingLabel="Saving…">
          {values.id ? "Save exercise" : "Create exercise"}
        </SubmitButton>
        <FormMessage state={state?.error ? { error: "Not saved. See the messages above." } : undefined} />
      </div>
    </form>
  );
}

export type MuscleFormValues = {
  id: string;
  name: string;
  location: string;
  function: string;
  origin: string;
  insertion: string;
  movements: string;
  trainingNotes: string;
  commonMistakes: string;
};

export function MuscleForm({ values }: { values: MuscleFormValues }) {
  const { state, pending, formProps } = useActionForm(updateMuscleAction);
  const f = state?.fields ?? {};
  return (
    <form {...formProps} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="id" value={values.id} />
      <Field label="Name" name="name" defaultValue={values.name} required error={f.name} />
      <TextAreaField label="Anatomical location" name="location" defaultValue={values.location} required error={f.location} />
      <TextAreaField label="Function" name="function" defaultValue={values.function} required error={f.function} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextAreaField label="Origin" name="origin" defaultValue={values.origin} error={f.origin} hint="Leave empty where a single origin would be misleading." />
        <TextAreaField label="Insertion" name="insertion" defaultValue={values.insertion} error={f.insertion} />
      </div>
      <TextAreaField label="Main movements" name="movements" defaultValue={values.movements} error={f.movements} hint="One per line." />
      <TextAreaField label="Training notes" name="trainingNotes" defaultValue={values.trainingNotes} error={f.trainingNotes} />
      <TextAreaField label="Common training mistakes" name="commonMistakes" defaultValue={values.commonMistakes} error={f.commonMistakes} hint="One per line." />
      <SubmitButton pending={pending} pendingLabel="Saving…">
        Save muscle
      </SubmitButton>
    </form>
  );
}
