import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/card";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { listOutbox } from "@/server/admin/service";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: "Mail outbox" };

export default async function AdminOutboxPage() {
  const admin = await requireAdmin();
  const mails = await listOutbox(admin);
  return (
    <>
      <PageHeader title="Mail outbox" description="The 50 most recent messages the platform has generated." />
      <div className="mb-5">
        <Alert tone="info">
          <strong>Development mode.</strong> No email provider is connected, so these messages were not delivered. They are stored here instead. Open a link from a message to complete that
          user&apos;s verification or password reset while testing.
        </Alert>
      </div>
      {mails.length === 0 ? (
        <EmptyState title="No messages yet">Verification and password-reset emails appear here.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {mails.map((m) => (
            <li key={m.id} className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-navy">{m.subject}</p>
                <Badge>{m.kind}</Badge>
              </div>
              <p className="text-xs text-navy-soft">
                To {m.toEmail} · {m.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
              </p>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words rounded-xl bg-canvas p-3 font-mono text-xs text-navy-soft">{m.body}</pre>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
