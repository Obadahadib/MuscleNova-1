"use client";

import { type FormEvent, startTransition, useActionState, useEffect, useRef } from "react";
import type { FormState } from "@/lib/form-state";

type ServerAction = (prev: FormState, formData: FormData) => Promise<FormState>;

/**
 * Connects a form to a server action.
 *
 * React clears a form after its action runs, which would wipe what the user
 * typed whenever validation fails. Submitting through onSubmit keeps the
 * entered values; the form is cleared only when `resetOnSuccess` is set.
 * `action` stays on the form so it still works before JavaScript has loaded.
 */
export function useActionForm(serverAction: ServerAction, opts: { resetOnSuccess?: boolean } = {}) {
  const [state, dispatch, pending] = useActionState(serverAction, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const { resetOnSuccess } = opts;

  useEffect(() => {
    if (resetOnSuccess && state?.success) ref.current?.reset();
  }, [state, resetOnSuccess]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return { state, pending, formProps: { ref, action: dispatch, onSubmit } };
}
