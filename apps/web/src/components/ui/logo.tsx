import Link from "next/link";

/** Original MuscleNova mark: an "M" with a nova spark. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#0b1f3f" />
      <path d="M7 23V10l7.5 8.5L22 10v13" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M25.5 3.5l1.1 3 3 1.1-3 1.1-1.1 3-1.1-3-3-1.1 3-1.1z" fill="#3be38f" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5" aria-label="MuscleNova home">
      <LogoMark />
      <span className="font-display text-lg font-bold tracking-tight text-navy">
        Muscle<span className="text-electric">Nova</span>
      </span>
    </Link>
  );
}
