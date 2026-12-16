"use client";

import type { FormState } from "@/lib/form-state";
import { Alert } from "@/components/ui/feedback";

/** Shows the form-level result of a server action. */
export function FormMessage({ state }: { state: FormState }) {
  if (state?.success) return <Alert tone="success">{state.success}</Alert>;
  if (state?.error) return <Alert tone="danger">{state.error}</Alert>;
  return null;
}
