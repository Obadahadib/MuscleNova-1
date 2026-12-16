import Link from "next/link";
import type { Macros } from "@/lib/nutrition";

const n0 = (v: number) => Math.round(v).toLocaleString("en-GB");

/** Calories and macronutrients on one line. */
export function MacroLine({ m, className = "" }: { m: Macros; className?: string }) {
  return (
    <span className={`text-sm text-navy-soft ${className}`}>
      <strong className="text-navy">{n0(m.kcal)} kcal</strong> · {n0(m.proteinG)} g protein · {n0(m.carbsG)} g carbohydrate · {n0(m.fatG)} g fat
    </span>
  );
}

export function MacroTiles({ m, per }: { m: Macros; per: string }) {
  const tiles: [string, string][] = [
    ["Calories", `${n0(m.kcal)} kcal`],
    ["Protein", `${n0(m.proteinG)} g`],
    ["Carbs", `${n0(m.carbsG)} g`],
    ["Fat", `${n0(m.fatG)} g`],
    ["Fibre", `${n0(m.fiberG)} g`],
  ];
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wide text-navy-soft">{per}</p>
      <dl className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-2">
        {tiles.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-mist px-3 py-2">
            <dt className="text-xs text-navy-soft">{k}</dt>
            <dd className="text-base font-bold text-navy">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const tabs = [
  { href: "/app/nutrition", label: "Diary" },
  { href: "/app/nutrition/foods", label: "Foods" },
  { href: "/app/nutrition/recipes", label: "Recipes" },
  { href: "/app/nutrition/meal-plans", label: "Meal plans" },
  { href: "/app/nutrition/profile", label: "Targets" },
  { href: "/app/supplements", label: "Supplements" },
];

export function NutritionTabs({ current }: { current: string }) {
  return (
    <nav aria-label="Nutrition sections" className="mb-5 flex gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 text-sm font-semibold">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.href === current ? "page" : undefined} className={`shrink-0 rounded-full px-3.5 py-1.5 ${t.href === current ? "bg-electric-tint text-electric-deep" : "text-navy-soft hover:text-navy"}`}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function EstimateNote() {
  return <p className="text-xs text-navy-soft">These figures are estimates from standard formulas, not a medical prescription. Individual needs vary; for medical conditions, pregnancy or eating concerns, speak to a doctor or registered dietitian.</p>;
}
