"use server";

import { redirect } from "next/navigation";
import type { FormState } from "@/lib/form-state";
import { rateLimit } from "@/server/auth/rate-limit";
import { authenticate, issueEmailVerification, registerUser, requestPasswordReset, resetPassword, verifyEmail } from "@/server/auth/service";
import { clientIp, endSession, requireUser, startSession } from "@/server/auth/session";

function tooMany(retryAfterSec: number): FormState {
  const minutes = Math.max(1, Math.ceil(retryAfterSec / 60));
  return { error: `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.` };
}

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const limit = rateLimit(`register:${await clientIp()}`, 10, 60 * 60 * 1000);
  if (!limit.ok) return tooMany(limit.retryAfterSec);
  const res = await registerUser({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!res.ok) return { error: res.error, fields: res.fields };
  await startSession(res.user.id);
  redirect("/app?welcome=1");
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const ip = await clientIp();
  const byIp = rateLimit(`login-ip:${ip}`, 30, 15 * 60 * 1000);
  const byAccount = rateLimit(`login:${ip}:${email}`, 8, 15 * 60 * 1000);
  if (!byIp.ok) return tooMany(byIp.retryAfterSec);
  if (!byAccount.ok) return tooMany(byAccount.retryAfterSec);
  // The address header can be forged, so each account also has a limit that does not depend on it.
  const byEmail = rateLimit(`login-account:${email}`, 20, 15 * 60 * 1000);
  if (!byEmail.ok) return tooMany(byEmail.retryAfterSec);
  const res = await authenticate({ email, password: formData.get("password") });
  if (!res.ok) return { error: res.error, fields: res.fields };
  await startSession(res.user.id);
  redirect("/app");
}

export async function logoutAction(): Promise<void> {
  await endSession();
  redirect("/");
}

export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const limit = rateLimit(`forgot:${await clientIp()}`, 5, 60 * 60 * 1000);
  if (!limit.ok) return tooMany(limit.retryAfterSec);
  await requestPasswordReset(String(formData.get("email") ?? ""));
  return { success: "If an account exists for that address, a reset link has been created. Email delivery is not connected yet, so it will not arrive in your inbox: ask the administrator for the link." };
}

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const limit = rateLimit(`reset:${await clientIp()}`, 10, 60 * 60 * 1000);
  if (!limit.ok) return tooMany(limit.retryAfterSec);
  const password = String(formData.get("password") ?? "");
  if (password !== String(formData.get("confirm") ?? "")) return { error: "Please fix the highlighted fields.", fields: { confirm: "Passwords do not match." } };
  const res = await resetPassword(String(formData.get("token") ?? ""), password);
  if (!res.ok) return { error: res.error, fields: res.fields };
  redirect("/login?reset=1");
}

export async function verifyEmailAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const res = await verifyEmail(String(formData.get("token") ?? ""));
  if (!res.ok) return { error: res.error };
  return { success: "Your email address is confirmed." };
}

export async function resendVerificationAction(): Promise<void> {
  const user = await requireUser();
  const limit = rateLimit(`verify:${user.id}`, 3, 60 * 60 * 1000);
  if (limit.ok) await issueEmailVerification(user.id);
  redirect(limit.ok ? "/app?verification=sent" : "/app?verification=limited");
}
