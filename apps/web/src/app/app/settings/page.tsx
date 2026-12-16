import type { Metadata } from "next";
import { ChangePasswordForm, DeleteAccountForm } from "@/components/forms/account-forms";
import { deleteTrackingDataAction } from "@/app/actions/training";
import { Button, buttonClass } from "@/components/ui/button";
import { Notices, checkbox } from "@/components/ui/notices";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/feedback";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  return (
    <>
      <PageHeader title="Account settings" description="Security, your data and privacy controls." />
      <Notices notice={sp.notice} error={sp.error} />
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
          <p className="mb-4 mt-1 text-sm text-navy-soft">Download a copy of everything MuscleNova stores about you, including your workouts, measurements and food diary, as a JSON file.</p>
          {/* A plain anchor: this is a file download served by a route handler. */}
          <a href="/app/settings/export" download className={buttonClass({ variant: "secondary" })}>
            Download my data
          </a>
        </Card>

        <Card>
          <CardTitle>Delete tracking records</CardTitle>
          <p className="mb-4 mt-1 text-sm text-navy-soft">Remove one kind of record and keep your account. This cannot be undone, so download your data first if you may want it later.</p>
          <div className="grid gap-5 sm:grid-cols-2">
            {[
              { what: "training", title: "Training records", text: "Delete all my workout plans, logged workouts and body measurements. Questionnaire answers are kept." },
              { what: "nutrition", title: "Nutrition records", text: "Delete my whole food diary, my meal plans and my own foods. Nutrition profile settings are kept." },
            ].map((d) => (
              <form key={d.what} action={deleteTrackingDataAction} className="space-y-3 rounded-xl border border-line p-4">
                <input type="hidden" name="what" value={d.what} />
                <p className="text-sm font-bold text-navy">{d.title}</p>
                <label className="flex items-start gap-2.5 text-sm text-navy">
                  <input type="checkbox" name="confirm" className={`${checkbox} mt-0.5`} />
                  {d.text}
                </label>
                <Button size="sm" variant="danger">
                  Delete {d.title.toLowerCase()}
                </Button>
              </form>
            ))}
          </div>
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
