import type { Metadata } from "next";
import { VerifyEmailForm } from "@/components/forms/auth-forms";
import { Alert } from "@/components/ui/feedback";

export const metadata: Metadata = { title: "Confirm email", referrer: "no-referrer" };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-bold text-navy">Confirm your email</h1>
      <p className="mb-6 mt-1 text-sm text-navy-soft">One click and your address is confirmed.</p>
      {token ? <VerifyEmailForm token={token} /> : <Alert tone="danger">This link is incomplete. Open the link from your email again.</Alert>}
    </>
  );
}
