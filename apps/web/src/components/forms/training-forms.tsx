"use client";

import { useActionForm } from "./use-action-form";
import { saveMeasurementAction, saveOnboardingAction, saveSetsAction } from "@/app/actions/training";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { checkbox, smallInput } from "@/components/ui/notices";
import { SubmitButton } from "@/components/ui/submit-button";
import { CATEGORY_LABELS, GOAL_LABELS, SESSION_MINUTES, SPLIT_CHOICES, SPLIT_LABELS } from "@/lib/training";
import { FormMessage } from "./form-shell";

export type OnboardingValues = {
  dateOfBirth: string;
  heightCm: string;
  weightKg: string;
  experience: string;
  goal: string;
  trainingDaysPerWeek: string;
  sessionMinutes: string;
  location: string;
  equipment: string[];
  preferredExercises: string[];
  avoidedExercises: string[];
  limitations: string;
  preferredSplit: string;
  priorities: string[];
};

type Option = { slug: string; name: string };

function Section({ step, title, hint, children }: { step: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
      <legend className="float-left mb-4 w-full">
        <span className="text-xs font-bold uppercase tracking-wide text-electric-deep">Step {step} of 5</span>
        <span className="mt-0.5 block text-lg font-bold text-navy">{title}</span>
        {hint ? <span className="mt-1 block text-sm font-normal text-navy-soft">{hint}</span> : null}
      </legend>
      <div className="clear-both space-y-5">{children}</div>
    </fieldset>
  );
}

function CheckGrid({ name, options, selected, columns = "sm:grid-cols-2" }: { name: string; options: Option[]; selected: string[]; columns?: string }) {
  return (
    <div className={`grid gap-x-4 gap-y-2.5 ${columns}`}>
      {options.map((o) => (
        <label key={o.slug} className="flex items-center gap-2.5 text-sm text-navy">
          <input type="checkbox" name={name} value={o.slug} defaultChecked={selected.includes(o.slug)} className={checkbox} />
          {o.name}
        </label>
      ))}
    </div>
  );
}

function ExercisePicker({ name, summary, groups, selected }: { name: string; summary: string; groups: { category: string; exercises: Option[] }[]; selected: string[] }) {
  return (
    <details className="rounded-xl border border-line" open={selected.length > 0}>
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-navy">
        {summary}
        {selected.length ? <span className="ml-2 font-normal text-navy-soft">({selected.length} chosen)</span> : null}
      </summary>
      <div className="space-y-4 border-t border-line px-4 py-4">
        {groups.map((g) => (
          <div key={g.category}>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-navy-soft">{CATEGORY_LABELS[g.category]}</p>
            <CheckGrid name={name} options={g.exercises} selected={selected} />
          </div>
        ))}
      </div>
    </details>
  );
}

export function OnboardingForm({ values, equipment, exerciseGroups, firstTime }: { values: OnboardingValues; equipment: Option[]; exerciseGroups: { category: string; exercises: Option[] }[]; firstTime: boolean }) {
  const { state, pending, formProps } = useActionForm(saveOnboardingAction);
  const f = state?.fields;
  return (
    <form {...formProps} className="space-y-5" noValidate>
      <FormMessage state={state} />

      <Section step={1} title="About you" hint="Used for nutrition estimates. All three are optional here.">
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Date of birth" name="dateOfBirth" type="date" defaultValue={values.dateOfBirth} error={f?.dateOfBirth} />
          <Field label="Height (cm)" name="heightCm" type="number" inputMode="decimal" step="0.1" defaultValue={values.heightCm} error={f?.heightCm} />
          <Field label="Weight (kg)" name="weightKg" type="number" inputMode="decimal" step="0.1" defaultValue={values.weightKg} error={f?.weightKg} />
        </div>
      </Section>

      <Section step={2} title="Your training">
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField label="Training experience" name="experience" defaultValue={values.experience} required error={f?.experience}>
            <option value="">Choose…</option>
            <option value="beginner">Beginner (under 1 year)</option>
            <option value="intermediate">Intermediate (1–3 years)</option>
            <option value="advanced">Advanced (3+ years)</option>
          </SelectField>
          <SelectField label="Main training goal" name="goal" defaultValue={values.goal} required error={f?.goal}>
            <option value="">Choose…</option>
            {Object.entries(GOAL_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
          <SelectField label="Training days per week" name="trainingDaysPerWeek" defaultValue={values.trainingDaysPerWeek} required error={f?.trainingDaysPerWeek}>
            <option value="">Choose…</option>
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <option key={d} value={d}>
                {d} {d === 1 ? "day" : "days"}
              </option>
            ))}
          </SelectField>
          <SelectField label="Preferred session length" name="sessionMinutes" defaultValue={values.sessionMinutes} error={f?.sessionMinutes}>
            {SESSION_MINUTES.map((m) => (
              <option key={m} value={m}>
                About {m} minutes
              </option>
            ))}
          </SelectField>
        </div>
      </Section>

      <Section step={3} title="Where you train and what you have" hint="Plans only use exercises you can actually do. Bodyweight exercises are always available.">
        <SelectField label="Where do you train?" name="location" defaultValue={values.location} error={f?.location}>
          <option value="gym">In a gym</option>
          <option value="home">At home</option>
        </SelectField>
        <div>
          <p className="mb-1.5 text-sm font-semibold text-navy">Available equipment</p>
          <p className="mb-3 text-xs text-navy-soft">Leave everything unticked if you train in a fully equipped gym. At home, tick what you own; with nothing ticked the plan uses bodyweight exercises only.</p>
          <CheckGrid name="equipment" options={equipment.filter((e) => e.slug !== "bodyweight")} selected={values.equipment} columns="sm:grid-cols-3" />
          {f?.equipment ? <p className="mt-1.5 text-sm text-danger">{f.equipment}</p> : null}
        </div>
      </Section>

      <Section step={4} title="Your preferences" hint="All optional.">
        <SelectField label="Preferred training split" name="preferredSplit" defaultValue={values.preferredSplit} error={f?.preferredSplit}>
          {SPLIT_CHOICES.map((s) => (
            <option key={s} value={s}>
              {SPLIT_LABELS[s]}
            </option>
          ))}
        </SelectField>
        <div>
          <p className="mb-1.5 text-sm font-semibold text-navy">Muscle groups to prioritise</p>
          <p className="mb-3 text-xs text-navy-soft">Choose up to two. They get a little more work each week.</p>
          <CheckGrid name="priorities" options={Object.entries(CATEGORY_LABELS).map(([slug, name]) => ({ slug, name }))} selected={values.priorities} columns="grid-cols-2 sm:grid-cols-5" />
          {f?.priorities ? <p className="mt-1.5 text-sm text-danger">{f.priorities}</p> : null}
        </div>
        <ExercisePicker name="preferredExercises" summary="Exercises you would like included" groups={exerciseGroups} selected={values.preferredExercises} />
        {f?.preferredExercises ? <p className="text-sm text-danger">{f.preferredExercises}</p> : null}
        <ExercisePicker name="avoidedExercises" summary="Exercises you want to avoid" groups={exerciseGroups} selected={values.avoidedExercises} />
        {f?.avoidedExercises ? <p className="text-sm text-danger">{f.avoidedExercises}</p> : null}
      </Section>

      <Section step={5} title="Training limitations">
        <TextAreaField
          label="Anything that limits your training? (optional)"
          name="limitations"
          maxLength={500}
          defaultValue={values.limitations}
          error={f?.limitations}
          hint="For your own reference and, later, your trainer. MuscleNova cannot assess injuries or medical conditions and does not change the plan based on this text. Use “exercises to avoid” above for movements you should not do, and ask a qualified healthcare professional about pain or injury."
        />
      </Section>

      <SubmitButton pending={pending} pendingLabel="Saving…">
        {firstTime ? "Save and create my plan" : "Save answers"}
      </SubmitButton>
    </form>
  );
}

export type SetRow = { weightKg: string; reps: string };

/** Weight and repetitions for each set of one exercise. Blank rows are ignored. */
export function SetLogForm({ sessionExerciseId, rows, previous, disabled }: { sessionExerciseId: string; rows: SetRow[]; previous: SetRow[]; disabled?: boolean }) {
  const { state, pending, formProps } = useActionForm(saveSetsAction);
  return (
    <form {...formProps} noValidate>
      <input type="hidden" name="sessionExerciseId" value={sessionExerciseId} />
      <div className="grid grid-cols-[2.5rem_1fr_1fr] items-center gap-x-3 gap-y-2">
        <span className="text-xs font-semibold text-navy-soft">Set</span>
        <span className="text-xs font-semibold text-navy-soft">Weight (kg)</span>
        <span className="text-xs font-semibold text-navy-soft">Repetitions</span>
        {rows.map((r, i) => (
          <div key={i} className="contents">
            <span className="text-sm font-semibold text-navy">{i + 1}</span>
            <input name="weightKg" type="text" inputMode="decimal" defaultValue={r.weightKg} placeholder={previous[i]?.weightKg ?? "0"} aria-label={`Set ${i + 1} weight in kilograms`} className={smallInput} disabled={disabled} />
            <input name="reps" type="text" inputMode="numeric" defaultValue={r.reps} placeholder={previous[i]?.reps ?? ""} aria-label={`Set ${i + 1} repetitions`} className={smallInput} disabled={disabled} />
          </div>
        ))}
      </div>
      {disabled ? null : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <SubmitButton pending={pending} pendingLabel="Saving…" size="sm">
            Save sets
          </SubmitButton>
          {state?.success ? <span className="text-sm font-semibold text-neon-ink" role="status">{state.success}</span> : null}
          {state?.error ? <span className="text-sm text-danger" role="alert">{state.error}</span> : null}
        </div>
      )}
    </form>
  );
}

export function MeasurementForm({ today }: { today: string }) {
  const { state, pending, formProps } = useActionForm(saveMeasurementAction);
  const f = state?.fields;
  const n = { type: "number", inputMode: "decimal", step: "0.1" } as const;
  return (
    <form {...formProps} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <Field label="Date" name="measuredOn" type="date" defaultValue={today} max={today} required error={f?.measuredOn} />
        <Field label="Body weight (kg)" name="weightKg" {...n} error={f?.weightKg} />
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-semibold text-electric-deep">Add body measurements (cm)</summary>
        <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-2">
          <Field label="Waist" name="waistCm" {...n} error={f?.waistCm} />
          <Field label="Chest" name="chestCm" {...n} error={f?.chestCm} />
          <Field label="Hips" name="hipsCm" {...n} error={f?.hipsCm} />
          <Field label="Upper arm" name="armCm" {...n} error={f?.armCm} />
          <Field label="Thigh" name="thighCm" {...n} error={f?.thighCm} />
        </div>
      </details>
      <SubmitButton pending={pending} pendingLabel="Saving…">
        Save entry
      </SubmitButton>
      <p className="text-xs text-navy-soft">One entry per day: saving again for the same date replaces what you fill in.</p>
    </form>
  );
}
