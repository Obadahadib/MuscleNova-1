import Link from "next/link";
import type { ComponentProps } from "react";

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60";
const sizes = { md: "h-11 px-5 text-sm", sm: "h-9 px-3.5 text-sm", lg: "h-12 px-6 text-base" };
const variants = {
  primary: "bg-electric text-white shadow-glow hover:bg-electric-deep",
  secondary: "border border-line bg-surface text-navy hover:bg-mist",
  ghost: "text-navy-soft hover:bg-mist hover:text-navy",
  danger: "bg-danger text-white hover:brightness-90",
};

type Style = { variant?: keyof typeof variants; size?: keyof typeof sizes };

export function buttonClass({ variant = "primary", size = "md" }: Style = {}, extra = "") {
  return `${base} ${sizes[size]} ${variants[variant]} ${extra}`;
}

export function Button({ variant, size, className, ...props }: ComponentProps<"button"> & Style) {
  return <button className={buttonClass({ variant, size }, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & Style) {
  return <Link className={buttonClass({ variant, size }, className)} {...props} />;
}
