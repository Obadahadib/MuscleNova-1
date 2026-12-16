import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/forms/auth-forms";
import { Alert } from "@/components/ui/feedback";
import { getCurrentUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  if (await getCurrentUser()) redirect("/app");
  const { reset } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-bold text-navy">Welcome back</h1>
      <p className="mb-6 mt-1 text-sm text-navy-soft">Sign in to continue your training.</p>
      {reset ? (
        <div className="mb-4">
          <Alert tone="success">Password updated. Sign in with your new password.</Alert>
        </div>
      ) : null}
      <LoginForm />
      <p className="mt-6 text-center text-sm text-navy-soft">
        New to MuscleNova?{" "}
        <Link href="/register" className="font-semibold text-electric hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
