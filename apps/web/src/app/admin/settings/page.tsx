import type { Metadata } from "next";
import { SettingsForm } from "@/components/forms/admin-forms";
import { Card, PageHeader } from "@/components/ui/card";
import { requireAdmin } from "@/server/auth/session";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const settings = await getSettings();
  return (
    <>
      <PageHeader title="Platform settings" description="General settings. AI settings are under AI coaches." />
      <Card>
        <SettingsForm values={settings} />
      </Card>
    </>
  );
}
