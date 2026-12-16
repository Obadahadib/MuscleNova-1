import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/forms/auth-forms";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-bold text-navy">Reset your password</h1>
      <p className="mb-6 mt-1 text-sm text-navy-soft">Enter your email address to create a link for setting a new password. Email delivery is not connected yet, so the administrator has to pass the link on.</p>
      <ForgotPasswordForm />
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-semibold text-electric hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
