import type { Metadata } from "next";
import Link from "next/link";
import { CoachAvatar } from "@/components/coaches/avatar";
import { DemoNotice, ModeBadge } from "@/components/coaches/mode-badge";
import { PageHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { listCoaches } from "@/server/ai/service";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Coaches" };

export default async function CoachesPage() {
  const user = await requireUser();
  const coaches = await listCoaches(user.id);
  const anyDemo = coaches.some((c) => c.enabled && c.mode.mode === "demo");
  return (
    <>
      <PageHeader title="Your five coaches" description="One specialist for each muscle category. Each coach keeps its own conversations with you and will point you to a colleague when a question belongs to them." />
      {anyDemo ? (
        <div className="mb-6">
          <Alert tone="info">
            <DemoNotice />
          </Alert>
        </div>
      ) : null}
      <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {coaches.map((c) => (
          <li key={c.slug} className="flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
            <div className="flex items-start gap-4">
              <CoachAvatar avatar={c.avatar} size={72} />
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-navy">{c.name}</h2>
                <p className="mt-0.5 text-sm text-navy-soft">{c.tagline}</p>
                <div className="mt-2">
                  <ModeBadge enabled={c.enabled} mode={c.mode.mode} />
                </div>
              </div>
            </div>
            <ul className="mt-4 flex flex-wrap gap-1.5">
              {c.specialties.slice(0, 6).map((s) => (
                <li key={s} className="rounded-lg border border-line bg-canvas px-2.5 py-1 text-xs font-semibold text-navy-soft">
                  {s}
                </li>
              ))}
            </ul>
            <div className="mt-5 flex-1" />
            <Link
              href={`/app/coaches/${c.slug}`}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-electric px-5 text-sm font-semibold text-white shadow-glow transition-colors hover:bg-electric-deep"
            >
              {c.enabled ? `Talk to the ${c.name}` : `Open the ${c.name}`}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-xs text-navy-soft">The coaches give general training education. They do not diagnose injuries or medical conditions; for pain or health concerns, please see a qualified healthcare professional.</p>
    </>
  );
}
