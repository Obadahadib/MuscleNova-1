import type { Metadata } from "next";
import { KnowledgeForm } from "@/components/forms/coach-forms";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Alert, Badge } from "@/components/ui/feedback";
import { listCoachesForAdmin, listKnowledge } from "@/server/ai/admin";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: "Knowledge notes" };

export default async function KnowledgePage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const [{ notice, error }, notes, coaches] = await Promise.all([searchParams, listKnowledge(admin), listCoachesForAdmin(admin)]);
  const options = coaches.map((c) => ({ slug: c.slug, name: c.name }));
  const groups = [{ slug: "", name: "Shared by all five coaches" }, ...options];
  return (
    <>
      <PageHeader
        title="Knowledge notes"
        description="Short explanations the coaches draw on, alongside the exercise and anatomy library. A note is used when a member's question contains one of its keywords."
        action={
          <ButtonLink href="/admin/ai" variant="secondary" size="sm">
            Back to AI coaches
          </ButtonLink>
        }
      />
      <div className="mb-5 space-y-3">
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
      </div>
      <div className="space-y-5">
        {groups.map((g) => {
          const mine = notes.filter((n) => (n.coachSlug ?? "") === g.slug);
          return (
            <Card key={g.slug || "shared"}>
              <CardTitle>
                {g.name} <span className="font-normal text-navy-soft">({mine.length})</span>
              </CardTitle>
              {mine.length === 0 ? (
                <p className="mt-2 text-sm text-navy-soft">No notes.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {mine.map((n) => (
                    <li key={n.id}>
                      <details className="group py-3">
                        <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm font-semibold text-navy">
                          {n.title}
                          {n.enabled ? null : <Badge tone="warn">Not in use</Badge>}
                          <span className="ml-auto text-xs font-semibold text-electric group-open:hidden">Edit</span>
                        </summary>
                        <div className="mt-4">
                          <KnowledgeForm values={{ id: n.id, coachSlug: n.coachSlug ?? "", title: n.title, keywords: n.keywords.join(", "), content: n.content, enabled: n.enabled }} coaches={options} />
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
        <Card>
          <CardTitle>Add a note</CardTitle>
          <div className="mt-4">
            <KnowledgeForm values={{ id: "", coachSlug: "", title: "", keywords: "", content: "", enabled: true }} coaches={options} />
          </div>
        </Card>
      </div>
    </>
  );
}
