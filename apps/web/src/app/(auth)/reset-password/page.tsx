import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/forms/auth-forms";
import { Alert } from "@/components/ui/feedback";

export const metadata: Metadata = { title: "Set a new password", referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-navy">Set a new password</h1>
      {token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <Alert tone="danger">
          This link is incomplete.{" "}
          <Link href="/forgot-password" className="font-semibold underline">
            Request a new reset link
          </Link>
          .
        </Alert>
      )}
    </>
  );
}
