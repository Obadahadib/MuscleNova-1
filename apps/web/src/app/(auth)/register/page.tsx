import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/forms/auth-forms";
import { Alert } from "@/components/ui/feedback";
import { getCurrentUser } from "@/server/auth/session";
import { getSetting } from "@/server/settings";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/app");
  const open = await getSetting("registrationOpen");
  return (
    <>
      <h1 className="text-2xl font-bold text-navy">Create your account</h1>
      <p className="mb-6 mt-1 text-sm text-navy-soft">Free. No payment details are asked for.</p>
      {open ? <RegisterForm /> : <Alert tone="warn">Registration is currently closed. Please check back later.</Alert>}
      <p className="mt-6 text-center text-sm text-navy-soft">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-electric hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
