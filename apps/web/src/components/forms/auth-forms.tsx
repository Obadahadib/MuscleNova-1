"use client";

import Link from "next/link";
import { useActionForm } from "./use-action-form";
import { forgotPasswordAction, loginAction, registerAction, resetPasswordAction, verifyEmailAction } from "@/app/actions/auth";
import { ButtonLink } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "./form-shell";

export function LoginForm() {
  const { state, pending, formProps } = useActionForm(loginAction);
  return (
    <form {...formProps} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field label="Email" name="email" type="email" autoComplete="email" required error={state?.fields?.email} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required error={state?.fields?.password} />
      <div className="text-right">
        <Link href="/forgot-password" className="text-sm font-semibold text-electric hover:underline">
          Forgot your password?
        </Link>
      </div>
      <SubmitButton pending={pending} className="w-full" pendingLabel="Signing in…">
        Sign in
      </SubmitButton>
    </form>
  );
}

export function RegisterForm() {
  const { state, pending, formProps } = useActionForm(registerAction);
  return (
    <form {...formProps} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field label="Name" name="displayName" autoComplete="name" required error={state?.fields?.displayName} />
      <Field label="Email" name="email" type="email" autoComplete="email" required error={state?.fields?.email} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        error={state?.fields?.password}
        hint="At least 10 characters, with a letter and a number."
      />
      <SubmitButton pending={pending} className="w-full" pendingLabel="Creating account…">
        Create account
      </SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm() {
  const { state, pending, formProps } = useActionForm(forgotPasswordAction);
  return (
    <form {...formProps} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <SubmitButton pending={pending} className="w-full" pendingLabel="Sending…">
        Send reset link
      </SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const { state, pending, formProps } = useActionForm(resetPasswordAction);
  return (
    <form {...formProps} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        error={state?.fields?.password}
        hint="At least 10 characters, with a letter and a number."
      />
      <Field label="Repeat new password" name="confirm" type="password" autoComplete="new-password" required error={state?.fields?.confirm} />
      <SubmitButton pending={pending} className="w-full" pendingLabel="Saving…">
        Set new password
      </SubmitButton>
    </form>
  );
}

export function VerifyEmailForm({ token }: { token: string }) {
  const { state, pending, formProps } = useActionForm(verifyEmailAction);
  if (state?.success) {
    return (
      <div className="space-y-4">
        <FormMessage state={state} />
        <ButtonLink href="/app" className="w-full">
          Continue to MuscleNova
        </ButtonLink>
      </div>
    );
  }
  return (
    <form {...formProps} className="space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <SubmitButton pending={pending} className="w-full" pendingLabel="Confirming…">
        Confirm my email address
      </SubmitButton>
    </form>
  );
}
