import type { ComponentProps, ReactNode } from "react";

const control =
  "h-11 w-full rounded-xl border bg-surface px-3.5 text-sm text-navy placeholder:text-navy-soft/60 transition-colors focus:border-electric focus:outline-none focus:ring-4 focus:ring-electric/15";

type Wrap = { label: string; name: string; error?: string; hint?: ReactNode };

function FieldWrap({ label, name, error, hint, children, htmlFor }: Wrap & { children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor ?? name} className="mb-1.5 block text-sm font-semibold text-navy">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${name}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-navy-soft">{hint}</p>
      ) : null}
    </div>
  );
}

export function Field({ label, name, error, hint, className = "", ...props }: Wrap & ComponentProps<"input">) {
  return (
    <FieldWrap label={label} name={name} error={error} hint={hint} htmlFor={props.id}>
      <input
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        className={`${control} ${error ? "border-danger" : "border-line"} ${className}`}
        {...props}
      />
    </FieldWrap>
  );
}

export function SelectField({ label, name, error, hint, children, className = "", ...props }: Wrap & ComponentProps<"select">) {
  return (
    <FieldWrap label={label} name={name} error={error} hint={hint} htmlFor={props.id}>
      <select id={name} name={name} className={`${control} ${error ? "border-danger" : "border-line"} ${className}`} {...props}>
        {children}
      </select>
    </FieldWrap>
  );
}

export function TextAreaField({ label, name, error, hint, className = "", ...props }: Wrap & ComponentProps<"textarea">) {
  return (
    <FieldWrap label={label} name={name} error={error} hint={hint} htmlFor={props.id}>
      <textarea
        id={name}
        name={name}
        className={`${control} h-auto min-h-24 py-2.5 ${error ? "border-danger" : "border-line"} ${className}`}
        {...props}
      />
    </FieldWrap>
  );
}
