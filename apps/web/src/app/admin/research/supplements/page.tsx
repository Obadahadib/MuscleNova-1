import type { Metadata } from "next";
import Link from "next/link";
import { SupplementForm } from "@/components/forms/research-forms";
import { PageHeader } from "@/components/ui/card";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { Notices } from "@/components/ui/notices";
import { requireAdmin } from "@/server/auth/session";
import { getSupplement, listSupplements } from "@/server/research/supplements";

export const metadata: Metadata = { title: "Supplement guide" };

export default async function AdminSupplementsPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const list = await listSupplements({ includeDrafts: true });
  const supplements = (await Promise.all(list.map((s) => getSupplement(s.slug, { includeDrafts: true })))).filter((s) => s !== null);
  return (
    <>
      <p className="mb-2 text-sm text-navy-soft">
        <Link href="/admin/research" className="font-semibold text-electric-deep hover:underline">
          Research library
        </Link>{" "}
        / Supplements
      </p>
      <PageHeader title="Supplement guide" description="Edit the wording of each entry, or hide it. Open an entry to change it." />
      <Notices notice={sp.notice} error={sp.error} />
      <div className="mb-5">
        <Alert tone="warn">
          Keep entries educational. State only what the linked research supports, do not present any supplement as necessary, and do not give dosing or medical advice. New supplements are added in the seed file together with their sources
          (see the database README).
        </Alert>
      </div>
      {supplements.length === 0 ? (
        <EmptyState title="No supplements yet" />
      ) : (
        <div className="space-y-3">
          {supplements.map((s) => (
            <details key={s.id} className="rounded-2xl border border-line bg-surface shadow-card">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-5 py-4">
                <span className="text-base font-bold text-navy">{s.name}</span>
                <span className="flex items-center gap-2">
                  <span className="text-xs text-navy-soft">
                    {s.research.length} linked {s.research.length === 1 ? "article" : "articles"}
                  </span>
                  <Badge tone={s.status === "published" ? "success" : "warn"}>{s.status === "published" ? "Published" : "Hidden"}</Badge>
                </span>
              </summary>
              <div className="border-t border-line px-5 py-5">
                <SupplementForm
                  values={{ id: s.id, name: s.name, whatItIs: s.whatItIs, evidence: s.evidence, evidenceLevel: s.evidenceLevel, benefits: s.benefits.join("\n"), limitations: s.limitations.join("\n"), risks: s.risks.join("\n"), status: s.status }}
                />
                {s.research.length ? (
                  <div className="mt-5 border-t border-line pt-4">
                    <p className="text-xs font-semibold text-navy-soft">Linked research</p>
                    <ul className="mt-2 space-y-1 text-sm">
                      {s.research.map((r) => (
                        <li key={r.id}>
                          <Link href={`/admin/research/${r.slug}`} className="font-semibold text-electric-deep hover:underline">
                            {r.title}
                          </Link>
                          {r.status !== "published" ? <span className="ml-2 text-xs font-medium text-warn-ink">Draft</span> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </details>
          ))}
        </div>
      )}
    </>
  );
}
