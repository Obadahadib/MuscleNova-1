import { Alert } from "./feedback";

/** Shows the result of the last action, passed back in the page address. */
export function Notices({ notice, error }: { notice?: string; error?: string }) {
  if (!notice && !error) return null;
  return (
    <div className="mb-5 space-y-3">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </div>
  );
}

export const checkbox = "size-4 shrink-0 rounded border-line text-electric accent-[var(--color-electric)]";
/** A compact input or select. `smallBox` leaves the width to the caller. */
export const smallBox = "h-10 rounded-lg border border-line bg-surface px-2.5 text-sm text-navy";
export const smallInput = `${smallBox} w-full`;
