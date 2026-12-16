import type { Metadata } from "next";
import Link from "next/link";
import { NutritionTabs } from "@/components/nutrition/parts";
import { PageHeader } from "@/components/ui/card";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { EVIDENCE_LABELS, type EvidenceLevel } from "@/lib/research";
import { requireUser } from "@/server/auth/session";
import { listSupplements } from "@/server/research/supplements";

export const metadata: Metadata = { title: "Supplement guide" };

const evidenceTone = { strong: "success", moderate: "info", limited: "warn" } as const;

export default async function SupplementsPage() {
  await requireUser();
  const supplements = await listSupplements();
  return (
    <>
      <PageHeader title="Supplement guide" description="What common training supplements are, what the research in our library says about them, and where the evidence stops." />
      <NutritionTabs current="/app/supplements" />
      <Alert tone="info">
        <strong>No supplement is necessary for progress.</strong> Training, enough food and protein, and sleep come first. This guide is educational and is not medical advice. If you have a medical condition, are pregnant or
        breastfeeding, are under 18, or take medication, speak to a doctor or pharmacist before using any supplement.
      </Alert>

      {supplements.length === 0 ? (
        <div className="mt-5">
          <EmptyState title="No supplements published yet" />
        </div>
      ) : (
        <ul className="mt-5 grid gap-4 md:grid-cols-2">
          {supplements.map((s) => (
            <li key={s.id} className="flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-card transition-colors hover:border-electric/40">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="text-lg font-bold text-navy">
                  <Link href={`/app/supplements/${s.slug}`} className="hover:text-electric-deep hover:underline">
                    {s.name}
                  </Link>
                </h2>
                <Badge tone={evidenceTone[s.evidenceLevel as EvidenceLevel] ?? "neutral"}>{EVIDENCE_LABELS[s.evidenceLevel as EvidenceLevel] ?? s.evidenceLevel}</Badge>
              </div>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-navy-soft">{s.whatItIs}</p>
              <p className="mt-4">
                <Link href={`/app/supplements/${s.slug}`} className="text-sm font-semibold text-electric hover:underline">
                  Evidence, limits and risks<span className="sr-only"> for {s.name}</span>
                </Link>
              </p>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 text-xs leading-relaxed text-navy-soft">
        The label on each entry describes how well the main claim is supported by the research in the MuscleNova library: it is not a recommendation to take the supplement. The text was drafted with AI assistance from published abstracts
        and has not been reviewed by a dietitian or doctor.
      </p>
    </>
  );
}
