import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleLinks } from "@/components/research/parts";
import { Card, CardTitle } from "@/components/ui/card";
import { Alert, Badge } from "@/components/ui/feedback";
import { EVIDENCE_LABELS, type EvidenceLevel } from "@/lib/research";
import { requireUser } from "@/server/auth/session";
import { getSupplement } from "@/server/research/supplements";

const evidenceTone = { strong: "success", moderate: "info", limited: "warn" } as const;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const supplement = await getSupplement(slug);
  return { title: supplement ? supplement.name : "Supplement not found" };
}

function Points({ items }: { items: string[] }) {
  return (
    <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-navy marker:text-electric">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export default async function SupplementPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireUser();
  const { slug } = await params;
  const s = await getSupplement(slug);
  if (!s) notFound();
  const level = s.evidenceLevel as EvidenceLevel;
  return (
    <>
      <p className="mb-3 text-sm text-navy-soft">
        <Link href="/app/supplements" className="font-semibold text-electric-deep hover:underline">
          Supplement guide
        </Link>{" "}
        / {s.name}
      </p>
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">{s.name}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-navy-soft">
          <Badge tone={evidenceTone[level] ?? "neutral"}>{EVIDENCE_LABELS[level] ?? s.evidenceLevel}</Badge>
          How well the main claim is supported by the research in our library.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardTitle>What it is</CardTitle>
            <p className="mt-3 text-sm leading-relaxed text-navy">{s.whatItIs}</p>
          </Card>
          <Card>
            <CardTitle>What the evidence says</CardTitle>
            <p className="mt-3 text-sm leading-relaxed text-navy">{s.evidence}</p>
          </Card>
          {s.benefits.length ? (
            <Card>
              <CardTitle>Potential benefits</CardTitle>
              <Points items={s.benefits} />
            </Card>
          ) : null}
          {s.limitations.length ? (
            <Card>
              <CardTitle>Limitations</CardTitle>
              <Points items={s.limitations} />
            </Card>
          ) : null}
          {s.risks.length ? (
            <Card>
              <CardTitle>Possible risks</CardTitle>
              <Points items={s.risks} />
            </Card>
          ) : null}
        </div>
        <div className="space-y-5">
          <Alert tone="warn">
            <strong>Not medical advice.</strong> MuscleNova does not recommend doses or tell you whether a supplement is right for you. Speak to a doctor or pharmacist first if you have a medical condition, are pregnant or breastfeeding, are
            under 18, or take medication.
          </Alert>
          <Card>
            <CardTitle>Relevant research</CardTitle>
            {s.research.length ? (
              <div className="mt-3">
                <ArticleLinks articles={s.research} />
              </div>
            ) : (
              <p className="mt-2 text-sm text-navy-soft">The research behind this entry is not currently published in the library.</p>
            )}
          </Card>
          <p className="text-xs leading-relaxed text-navy-soft">
            This entry was drafted with AI assistance from the abstracts of the research listed above and has not been reviewed by a dietitian or doctor. Supplements are not necessary for progress.
          </p>
        </div>
      </div>
    </>
  );
}
