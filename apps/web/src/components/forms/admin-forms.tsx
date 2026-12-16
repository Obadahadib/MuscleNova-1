"use client";

import { useActionForm } from "./use-action-form";
import { updateSettingsAction } from "@/app/actions/admin";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "./form-shell";

export function SettingsForm({ values }: { values: { siteTagline: string; supportEmail: string; registrationOpen: boolean } }) {
  const { state, pending, formProps } = useActionForm(updateSettingsAction);
  return (
    <form {...formProps} className="max-w-xl space-y-5" noValidate>
      <FormMessage state={state} />
      <Field label="Site tagline" name="siteTagline" defaultValue={values.siteTagline} error={state?.fields?.siteTagline} hint="Shown on the public home page." />
      <Field label="Support email" name="supportEmail" type="email" defaultValue={values.supportEmail} error={state?.fields?.supportEmail} hint="Shown in the site footer. Leave empty to hide it." />
      <label className="flex items-start gap-3 rounded-xl border border-line bg-canvas p-4">
        <input type="checkbox" name="registrationOpen" defaultChecked={values.registrationOpen} className="mt-0.5 size-4 accent-electric" />
        <span>
          <span className="block text-sm font-semibold text-navy">Allow new registrations</span>
          <span className="block text-xs text-navy-soft">When off, the sign-up page is closed and nobody can create an account.</span>
        </span>
      </label>
      <SubmitButton pending={pending} pendingLabel="Saving…">Save settings</SubmitButton>
    </form>
  );
}
