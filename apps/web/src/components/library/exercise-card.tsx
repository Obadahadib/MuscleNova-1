import Link from "next/link";
import { toggleFavoriteAction } from "@/app/actions/library";
import { Badge } from "@/components/ui/feedback";
import type { ExerciseCard as Card } from "@/server/library/service";
import { labels } from "@/server/library/taxonomy";

export function FavoriteButton({ exerciseId, isFavorite, name, withLabel = false }: { exerciseId: string; isFavorite: boolean; name: string; withLabel?: boolean }) {
  return (
    <form action={toggleFavoriteAction}>
      <input type="hidden" name="exerciseId" value={exerciseId} />
      <button
        type="submit"
        aria-pressed={isFavorite}
        aria-label={isFavorite ? `Remove ${name} from favorites` : `Add ${name} to favorites`}
        title={isFavorite ? "Remove from favorites" : "Add to favorites"}
        className={`inline-flex h-9 items-center gap-2 rounded-xl border px-2.5 text-sm font-semibold transition-colors ${
          isFavorite ? "border-neon/50 bg-neon-tint text-neon-ink" : "border-line bg-surface text-navy-soft hover:bg-mist hover:text-navy"
        }`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill={isFavorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z" />
        </svg>
        {withLabel ? (isFavorite ? "In favorites" : "Add to favorites") : null}
      </button>
    </form>
  );
}

const difficultyTone = { beginner: "success", intermediate: "info", advanced: "warn" } as const;

/**
 * `compareForm` is the id of a GET form on the page; ticking the box adds this
 * exercise to that form, so comparison works without any client-side script.
 */
export function ExerciseCard({ exercise, compareForm, showFavorite = true }: { exercise: Card; compareForm?: string; showFavorite?: boolean }) {
  return (
    <li className="flex flex-col rounded-2xl border border-line bg-surface p-4 shadow-card transition-colors hover:border-electric/40 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[11px] font-bold uppercase tracking-wider text-electric">{exercise.categorySlug}</p>
          <h3 className="mt-0.5 text-base font-bold leading-snug text-navy">
            <Link href={`/app/exercises/${exercise.slug}`} className="hover:text-electric">
              {exercise.name}
            </Link>
          </h3>
        </div>
        {showFavorite ? <FavoriteButton exerciseId={exercise.id} isFavorite={exercise.isFavorite} name={exercise.name} /> : null}
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-navy-soft">{exercise.description}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge tone={difficultyTone[exercise.difficulty]}>{labels.difficulty[exercise.difficulty]}</Badge>
        <Badge>{exercise.mechanics === "compound" ? "Compound" : "Isolation"}</Badge>
        <Badge>{exercise.equipmentName}</Badge>
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 pt-4 text-xs text-navy-soft">
        <span className="truncate">{exercise.primaryMuscle ? `Targets ${exercise.primaryMuscle}` : ""}</span>
        {compareForm ? (
          <label className="flex shrink-0 cursor-pointer items-center gap-1.5 font-semibold text-navy-soft">
            <input type="checkbox" name="ids" value={exercise.slug} form={compareForm} className="size-4 accent-electric" />
            Compare
          </label>
        ) : null}
      </div>
    </li>
  );
}

export function ExerciseGrid({ children }: { children: React.ReactNode }) {
  return <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{children}</ul>;
}
