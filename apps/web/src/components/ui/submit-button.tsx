"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "./button";

/** Submit button with a loading state while its form's server action runs. */
export function SubmitButton({
  children,
  pending,
  pendingLabel = "Working…",
  ...props
}: ComponentProps<typeof Button> & { pending?: boolean; pendingLabel?: string }) {
  const status = useFormStatus();
  const busy = pending ?? status.pending;
  return (
    <Button type="submit" disabled={busy} aria-busy={busy} {...props}>
      {busy ? pendingLabel : children}
    </Button>
  );
}
