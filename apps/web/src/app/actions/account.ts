"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/lib/form-state";
import { changePassword, deleteAccount, updateProfile } from "@/server/auth/service";
import { endSession, requireUser, startSession } from "@/server/auth/session";

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const res = await updateProfile(user.id, Object.fromEntries(formData));
  if (!res.ok) return { error: res.error, fields: res.fields };
  revalidatePath("/app", "layout");
  return { success: "Profile saved." };
}

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const next = String(formData.get("newPassword") ?? "");
  if (next !== String(formData.get("confirm") ?? "")) return { error: "Please fix the highlighted fields.", fields: { confirm: "Passwords do not match." } };
  const res = await changePassword(user.id, String(formData.get("currentPassword") ?? ""), next);
  if (!res.ok) return { error: res.error, fields: res.fields };
  // Every session was signed out; start a fresh one for this device.
  await startSession(user.id);
  return { success: "Password changed. Other devices have been signed out." };
}

export async function deleteAccountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (String(formData.get("confirm") ?? "").trim() !== "DELETE") return { error: "Please fix the highlighted fields.", fields: { confirm: "Type DELETE to confirm." } };
  const res = await deleteAccount(user.id, String(formData.get("password") ?? ""));
  if (!res.ok) return { error: res.error, fields: res.fields };
  await endSession();
  redirect("/?deleted=1");
}
