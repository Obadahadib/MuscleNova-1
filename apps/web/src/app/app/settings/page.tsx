import type { Metadata } from "next";
import { ChangePasswordForm, DeleteAccountForm } from "@/components/forms/account-forms";
import { buttonClass } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/feedback";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Account settings" description="Security, your data and privacy controls." />
      <div className="space-y-5">
        <Card>
          <CardTitle>Account</CardTitle>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-navy-soft">Email</dt>
              <dd className="mt-1 break-all font-semibold text-navy">{user.email}</dd>
            </div>
            <div>
              <dt className="text-navy-soft">Email status</dt>
              <dd className="mt-1">{user.emailVerifiedAt ? <Badge tone="success">Confirmed</Badge> : <Badge tone="warn">Not confirmed</Badge>}</dd>
            </div>
            <div>
              <dt className="text-navy-soft">Member since</dt>
              <dd className="mt-1 font-semibold text-navy">{user.createdAt.toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric" })}</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <CardTitle>Change password</CardTitle>
          <p className="mb-4 mt-1 text-sm text-navy-soft">Changing your password signs you out on every other device.</p>
          <ChangePasswordForm />
        </Card>

        <Card>
          <CardTitle>Your data</CardTitle>
          <p className="mb-4 mt-1 text-sm text-navy-soft">Download a copy of everything MuscleNova stores about your account, as a JSON file.</p>
          {/* A plain anchor: this is a file download served by a route handler. */}
          <a href="/app/settings/export" download className={buttonClass({ variant: "secondary" })}>
            Download my data
          </a>
        </Card>

        <Card className="border-danger/30">
          <CardTitle className="text-danger">Delete account</CardTitle>
          <p className="mb-4 mt-1 text-sm text-navy-soft">This permanently removes your account, profile and all related data. It cannot be undone.</p>
          <DeleteAccountForm />
        </Card>
      </div>
    </>
  );
}
