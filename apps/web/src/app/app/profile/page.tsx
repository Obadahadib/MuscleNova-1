import type { Metadata } from "next";
import { ProfileForm } from "@/components/forms/account-forms";
import { Card, PageHeader } from "@/components/ui/card";
import { getProfile } from "@/server/auth/service";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const p = await getProfile(user.id);
  return (
    <>
      <PageHeader title="Profile" description="Your training details. Everything here is private to your account." />
      <Card>
        <ProfileForm
          values={{
            displayName: user.displayName,
            dateOfBirth: p?.dateOfBirth ?? "",
            heightCm: p?.heightCm ? String(Number(p.heightCm)) : "",
            weightKg: p?.weightKg ? String(Number(p.weightKg)) : "",
            experience: p?.experience ?? "",
            goal: p?.goal ?? "",
            trainingDaysPerWeek: p?.trainingDaysPerWeek ? String(p.trainingDaysPerWeek) : "",
            bio: p?.bio ?? "",
          }}
        />
      </Card>
    </>
  );
}
