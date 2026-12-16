"use client";

import { useActionForm } from "./use-action-form";
import { changePasswordAction, deleteAccountAction, updateProfileAction } from "@/app/actions/account";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "./form-shell";

export type ProfileValues = {
  displayName: string;
  dateOfBirth: string;
  heightCm: string;
  weightKg: string;
  experience: string;
  goal: string;
  trainingDaysPerWeek: string;
  bio: string;
};

export function ProfileForm({ values }: { values: ProfileValues }) {
  const { state, pending, formProps } = useActionForm(updateProfileAction);
  const f = state?.fields;
  return (
    <form {...formProps} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" name="displayName" defaultValue={values.displayName} required error={f?.displayName} />
        <Field label="Date of birth" name="dateOfBirth" type="date" defaultValue={values.dateOfBirth} error={f?.dateOfBirth} />
        <Field label="Height (cm)" name="heightCm" type="number" inputMode="decimal" step="0.1" defaultValue={values.heightCm} error={f?.heightCm} />
        <Field label="Weight (kg)" name="weightKg" type="number" inputMode="decimal" step="0.1" defaultValue={values.weightKg} error={f?.weightKg} />
        <SelectField label="Training experience" name="experience" defaultValue={values.experience} error={f?.experience}>
          <option value="">Not set</option>
          <option value="beginner">Beginner (under 1 year)</option>
          <option value="intermediate">Intermediate (1–3 years)</option>
          <option value="advanced">Advanced (3+ years)</option>
        </SelectField>
        <SelectField label="Main training goal" name="goal" defaultValue={values.goal} error={f?.goal}>
          <option value="">Not set</option>
          <option value="hypertrophy">Muscle hypertrophy</option>
          <option value="strength">Strength</option>
          <option value="general_fitness">General fitness</option>
          <option value="maintenance">Muscle maintenance</option>
          <option value="consistency">Improved training consistency</option>
        </SelectField>
        <Field
          label="Training days per week"
          name="trainingDaysPerWeek"
          type="number"
          inputMode="numeric"
          min={1}
          max={7}
          defaultValue={values.trainingDaysPerWeek}
          error={f?.trainingDaysPerWeek}
        />
      </div>
      <TextAreaField label="About you (optional)" name="bio" maxLength={500} defaultValue={values.bio} error={f?.bio} hint="Up to 500 characters. Only you and your trainer can see this." />
      <SubmitButton pending={pending} pendingLabel="Saving…">Save profile</SubmitButton>
    </form>
  );
}

export function ChangePasswordForm() {
  const { state, pending, formProps } = useActionForm(changePasswordAction, { resetOnSuccess: true });
  const f = state?.fields;
  return (
    <form {...formProps} className="max-w-md space-y-4" noValidate>
      <FormMessage state={state} />
      <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" required error={f?.currentPassword} />
      <Field label="New password" name="newPassword" type="password" autoComplete="new-password" required error={f?.newPassword} hint="At least 10 characters, with a letter and a number." />
      <Field label="Repeat new password" name="confirm" type="password" autoComplete="new-password" required error={f?.confirm} />
      <SubmitButton pending={pending} variant="secondary" pendingLabel="Saving…">
        Change password
      </SubmitButton>
    </form>
  );
}

export function DeleteAccountForm() {
  const { state, pending, formProps } = useActionForm(deleteAccountAction);
  const f = state?.fields;
  return (
    <form {...formProps} className="max-w-md space-y-4" noValidate>
      <FormMessage state={state} />
      <Field label="Your password" name="password" type="password" autoComplete="current-password" required error={f?.password} />
      <Field label="Type DELETE to confirm" name="confirm" autoComplete="off" required error={f?.confirm} />
      <SubmitButton pending={pending} variant="danger" pendingLabel="Deleting…">
        Permanently delete my account
      </SubmitButton>
    </form>
  );
}
