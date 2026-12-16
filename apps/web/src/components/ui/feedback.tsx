import type { ReactNode } from "react";

const tones = {
  info: "bg-electric-tint text-electric-deep border-electric/20",
  success: "bg-neon-tint text-neon-ink border-neon/40",
  warn: "bg-warn-tint text-warn-ink border-warn-ink/20",
  danger: "bg-danger-tint text-danger border-danger/20",
  neutral: "bg-mist text-navy-soft border-line",
};
export type Tone = keyof typeof tones;

export function Alert({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${tones[tone]}`}>
      {children}
    </div>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center">
      <p className="font-semibold text-navy">{title}</p>
      {children ? <p className="mx-auto mt-1 max-w-md text-sm text-navy-soft">{children}</p> : null}
    </div>
  );
}
