"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DRAWN_SLUGS, HIDDEN_MUSCLES } from "@/lib/anatomy-model";
import { RESEARCH_TYPE_INFO, type ResearchType } from "@/lib/research";
import type { ExplorerData, ExplorerMuscle } from "@/server/library/explorer";
import type { ViewCommand } from "./anatomy-canvas";

const AnatomyCanvas = dynamic(() => import("./anatomy-canvas"), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-sm text-navy-soft">Loading the 3D model…</p>,
});

const toolButton = "inline-flex h-9 items-center justify-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-navy hover:border-electric hover:text-electric-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric";
const chip = (active: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${active ? "border-electric bg-electric text-white" : "border-line bg-surface text-navy hover:border-electric hover:text-electric-deep"}`;

export function AnatomyExplorer({ data }: { data: ExplorerData }) {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [command, setCommand] = useState<ViewCommand | null>(null);
  const [focusNonce, setFocusNonce] = useState(0);
  const [unavailable, setUnavailable] = useState(false);

  const bySlug = useMemo(() => new Map(data.muscles.map((m) => [m.slug, m])), [data.muscles]);
  const names = useMemo(() => Object.fromEntries(data.muscles.map((m) => [m.slug, m.name])), [data.muscles]);
  const selected = selectedSlug ? (bySlug.get(selectedSlug) ?? null) : null;

  /** The drawn regions that show a muscle: itself, or its parts when it is a group. */
  const regions = (m: ExplorerMuscle) => [m.slug, ...m.children.map((c) => c.slug)].filter((s) => DRAWN_SLUGS.has(s));
  const highlighted = selected ? regions(selected) : [];
  const tinted = !selected && category ? data.muscles.filter((m) => m.categorySlug === category).flatMap(regions) : [];
  const send = (kind: ViewCommand["kind"]) => setCommand((c) => ({ kind, nonce: (c?.nonce ?? 0) + 1 }));

  function choose(slug: string, fromModel: boolean) {
    const m = bySlug.get(slug);
    if (!m) return;
    setSelectedSlug(slug);
    setCategory(m.categorySlug);
    if (!fromModel) setFocusNonce((n) => n + 1);
  }

  const inCategory = category ? data.muscles.filter((m) => m.categorySlug === category) : [];
  const categoryName = (slug: string) => data.categories.find((c) => c.slug === slug)?.name ?? slug;
  const research = selected ? (data.research[selected.categorySlug]?.length ? data.research[selected.categorySlug] : data.generalResearch) : [];
  const researchIsGeneral = selected ? !data.research[selected.categorySlug]?.length : false;

  return (
    <section aria-labelledby="explorer-title" className="mb-8">
      <h2 id="explorer-title" className="sr-only">
        3D anatomy explorer
      </h2>
      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
            {unavailable ? (
              <div className="flex h-56 flex-col items-center justify-center gap-2 bg-mist px-6 text-center">
                <p className="font-semibold text-navy">The 3D model can&apos;t be shown on this device</p>
                <p className="max-w-sm text-sm text-navy-soft">Your browser did not start 3D graphics (WebGL). Everything is still available: choose a muscle from the list below.</p>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1.5 border-b border-line px-3 py-2.5 sm:gap-2 sm:px-4">
                  <button type="button" className={toolButton} onClick={() => send("front")}>
                    Front
                  </button>
                  <button type="button" className={toolButton} onClick={() => send("back")}>
                    Back
                  </button>
                  <button type="button" className={toolButton} onClick={() => send("reset")}>
                    Reset
                  </button>
                  <span className="ml-auto flex gap-1.5 sm:gap-2">
                    <button type="button" className={`${toolButton} w-9 px-0`} onClick={() => send("zoom-out")} aria-label="Zoom out">
                      −
                    </button>
                    <button type="button" className={`${toolButton} w-9 px-0`} onClick={() => send("zoom-in")} aria-label="Zoom in">
                      +
                    </button>
                  </span>
                </div>
                <div className="relative h-[380px] bg-gradient-to-b from-canvas to-mist sm:h-[480px] lg:h-[560px]">
                  <AnatomyCanvas selected={highlighted} tinted={tinted} names={names} command={command} focusNonce={focusNonce} onSelect={(slug) => choose(slug, true)} onUnavailable={() => setUnavailable(true)} />
                  {selected ? (
                    <p className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-electric px-2.5 py-1 text-xs font-bold text-white shadow-card" aria-hidden="true">
                      {selected.name}
                    </p>
                  ) : null}
                </div>
                <p className="border-t border-line px-3 py-2.5 text-xs text-navy-soft sm:px-4">
                  Drag to rotate. Pinch, hold Ctrl and scroll, or use + and − to zoom. Right-drag or two-finger drag to move. Click or tap a muscle to select it.
                </p>
              </>
            )}
          </div>

          <div className="mt-4 rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
            <p id="picker-label" className="text-sm font-bold text-navy">
              Choose from the list
            </p>
            <div role="group" aria-labelledby="picker-label" className="mt-3 flex flex-wrap gap-2">
              {data.categories.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  aria-pressed={category === c.slug}
                  className={chip(category === c.slug)}
                  onClick={() => {
                    setCategory(category === c.slug && !selected ? null : c.slug);
                    setSelectedSlug(null);
                    setFocusNonce((n) => n + 1);
                  }}
                >
                  {c.name}
                </button>
              ))}
            </div>
            {category ? (
              <ul className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-4" aria-label={`${categoryName(category)} muscles`}>
                {inCategory.map((m) => {
                  const active = selectedSlug === m.slug;
                  return (
                    <li key={m.slug}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => choose(m.slug, false)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                          active ? "border-electric bg-electric-tint text-electric-deep" : `border-line bg-canvas hover:border-electric hover:text-electric-deep ${m.parent ? "text-navy-soft" : "text-navy"}`
                        }`}
                      >
                        {m.name}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-navy-soft">Pick one of the five muscle groups to highlight it on the model and list its muscles.</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-2" aria-live="polite">
          {selected ? (
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
              <p className="font-display text-xs font-bold uppercase tracking-wider text-electric">{categoryName(selected.categorySlug)}</p>
              <h3 className="mt-1 text-xl font-bold text-navy">{selected.name}</h3>
              {selected.parent ? (
                <p className="mt-1 text-sm text-navy-soft">
                  Part of the{" "}
                  <button type="button" className="font-semibold text-electric-deep hover:underline" onClick={() => choose(selected.parent!.slug, false)}>
                    {selected.parent.name.toLowerCase()}
                  </button>
                </p>
              ) : null}
              {highlighted.length === 0 ? (
                <p className="mt-3 rounded-xl border border-warn-ink/20 bg-warn-tint px-3 py-2 text-xs text-warn-ink">{HIDDEN_MUSCLES[selected.slug] ?? "This muscle is not drawn on the surface model."}</p>
              ) : null}

              <dl className="mt-4 space-y-4 text-sm">
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-navy-soft">Location</dt>
                  <dd className="mt-1 leading-relaxed text-navy">{selected.location}</dd>
                </div>
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-navy-soft">Function</dt>
                  <dd className="mt-1 leading-relaxed text-navy">{selected.function}</dd>
                </div>
                {selected.children.length ? (
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wide text-navy-soft">Subdivisions</dt>
                    <dd className="mt-1.5 flex flex-wrap gap-1.5">
                      {selected.children.map((c) => (
                        <button key={c.slug} type="button" onClick={() => choose(c.slug, false)} className="rounded-lg border border-line bg-canvas px-2.5 py-1 text-xs font-semibold text-navy hover:border-electric hover:text-electric-deep">
                          {c.name}
                        </button>
                      ))}
                    </dd>
                  </div>
                ) : null}
                {selected.trainingNotes ? (
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wide text-navy-soft">Training</dt>
                    <dd className="mt-1 leading-relaxed text-navy">{selected.trainingNotes}</dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-navy-soft">Recommended exercises</dt>
                  <dd className="mt-1.5">
                    {selected.exercises.length ? (
                      <ul className="space-y-1">
                        {selected.exercises.map((e) => (
                          <li key={e.slug}>
                            <Link href={`/app/exercises/${e.slug}`} className="font-semibold text-electric-deep hover:underline">
                              {e.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-navy-soft">No exercise in the library lists this muscle yet.</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-navy-soft">{researchIsGeneral ? "Research on training in general" : `Research on the ${categoryName(selected.categorySlug).toLowerCase()}`}</dt>
                  <dd className="mt-1.5">
                    {research.length ? (
                      <ul className="space-y-2">
                        {research.map((a) => (
                          <li key={a.slug}>
                            <Link href={`/app/research/${a.slug}`} className="font-semibold text-electric-deep hover:underline">
                              {a.title}
                            </Link>
                            <span className="block text-xs text-navy-soft">
                              {RESEARCH_TYPE_INFO[a.researchType as ResearchType]?.label ?? a.researchType}
                              {a.year ? ` · ${a.year}` : ""}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-navy-soft">No articles published yet.</span>
                    )}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                <Link href={`/app/muscles/${selected.slug}`} className="inline-flex h-9 items-center rounded-xl bg-electric px-3.5 text-sm font-semibold text-white hover:bg-electric-deep">
                  Full muscle guide
                </Link>
                <Link href={`/app/coaches/${selected.categorySlug}`} className="inline-flex h-9 items-center rounded-xl border border-line bg-surface px-3.5 text-sm font-semibold text-navy hover:border-electric">
                  Ask the {categoryName(selected.categorySlug)} coach
                </Link>
                <Link href={`/app/exercises?muscle=${selected.slug}`} className="inline-flex h-9 items-center rounded-xl border border-line bg-surface px-3.5 text-sm font-semibold text-navy hover:border-electric">
                  All exercises
                </Link>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-line bg-surface p-6 text-center">
              <p className="font-semibold text-navy">Select a muscle</p>
              <p className="mx-auto mt-1 max-w-xs text-sm text-navy-soft">Click a muscle on the model, or choose one from the list, to see where it is, what it does, how to train it and what the research says.</p>
            </div>
          )}
          <p className="mt-3 text-xs leading-relaxed text-navy-soft">
            <strong className="text-navy">About this model.</strong> It is a simplified figure drawn for MuscleNova to help you find and select muscles. Shapes and positions are approximate and it is not an anatomically exact model. Deep muscles are
            in the list but are not drawn.
          </p>
        </div>
      </div>
    </section>
  );
}
