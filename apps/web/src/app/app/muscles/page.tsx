import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { AnatomyExplorer } from "@/components/anatomy/anatomy-explorer";
import { Badge } from "@/components/ui/feedback";
import { requireUser } from "@/server/auth/session";
import { getExplorerData } from "@/server/library/explorer";
import { getAnatomy } from "@/server/library/service";

export const metadata: Metadata = { title: "Muscle anatomy" };

export default async function MusclesPage() {
  await requireUser();
  const [anatomy, explorer] = await Promise.all([getAnatomy(), getExplorerData()]);
  return (
    <>
      <PageHeader title="Muscle anatomy" description="Explore the body in 3D: rotate the model, select a muscle, and see what it does, how to train it and what the research says. The full written guide is below." />
      <AnatomyExplorer data={explorer} />
      <h2 className="mb-3 text-lg font-bold text-navy">All muscles by group</h2>
      <nav aria-label="Categories" className="mb-6 flex flex-wrap gap-2">
        {anatomy.map((c) => (
          <a key={c.slug} href={`#${c.slug}`} className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-semibold text-navy hover:border-electric hover:text-electric">
            {c.name}
          </a>
        ))}
      </nav>
      <div className="space-y-6">
        {anatomy.map((c, i) => (
          <section key={c.slug} id={c.slug} aria-labelledby={`h-${c.slug}`} className="scroll-mt-20 rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="font-display text-xs font-bold text-electric">0{i + 1}</span>
                <h3 id={`h-${c.slug}`} className="text-xl font-bold text-navy">
                  {c.name}
                </h3>
                <p className="mt-1 max-w-2xl text-sm text-navy-soft">{c.description}</p>
              </div>
              <ButtonLink href={`/app/exercises?category=${c.slug}`} variant="secondary" size="sm">
                {c.exerciseCount} exercises
              </ButtonLink>
            </div>
            <ul className="mt-5 grid gap-3 md:grid-cols-2">
              {c.muscles.map((m) => (
                <li key={m.id} className="rounded-xl border border-line bg-canvas p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/app/muscles/${m.slug}`} className="font-semibold text-navy hover:text-electric">
                      {m.name}
                    </Link>
                    {m.children.length > 0 ? <Badge tone="info">{m.children.length} parts</Badge> : null}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-navy-soft">{m.location}</p>
                  {m.children.length > 0 ? (
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {m.children.map((child) => (
                        <li key={child.id}>
                          <Link href={`/app/muscles/${child.slug}`} className="inline-flex rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-navy-soft hover:border-electric hover:text-electric">
                            {child.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
