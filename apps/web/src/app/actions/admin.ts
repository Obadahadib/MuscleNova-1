"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/lib/form-state";
import { setUserRole, setUserStatus } from "@/server/admin/service";
import { requireAdmin } from "@/server/auth/session";
import type { Role } from "@/server/db/schema";
import { setSetting } from "@/server/settings";

function back(q: string, params: Record<string, string>): never {
  const sp = new URLSearchParams(params);
  if (q) sp.set("q", q);
  redirect(`/admin/users?${sp}`);
}

export async function setUserRoleAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const q = String(formData.get("q") ?? "");
  const res = await setUserRole(admin, String(formData.get("userId") ?? ""), String(formData.get("role") ?? "") as Role);
  back(q, res.ok ? { notice: "Role updated." } : { error: res.error });
}

export async function setUserStatusAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const q = String(formData.get("q") ?? "");
  const status = String(formData.get("status") ?? "") as "active" | "suspended";
  const res = await setUserStatus(admin, String(formData.get("userId") ?? ""), status);
  back(q, res.ok ? { notice: status === "suspended" ? "Account suspended and signed out." : "Account reactivated." } : { error: res.error });
}

export async function updateSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const siteTagline = String(formData.get("siteTagline") ?? "").trim();
  const supportEmail = String(formData.get("supportEmail") ?? "").trim();
  const fields: Record<string, string> = {};
  if (siteTagline.length < 5 || siteTagline.length > 120) fields.siteTagline = "Use between 5 and 120 characters.";
  if (supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) fields.supportEmail = "Enter a valid email address or leave it empty.";
  if (Object.keys(fields).length) return { error: "Please fix the highlighted fields.", fields };
  await setSetting("siteTagline", siteTagline, admin.id);
  await setSetting("supportEmail", supportEmail, admin.id);
  await setSetting("registrationOpen", formData.get("registrationOpen") === "on", admin.id);
  revalidatePath("/", "layout");
  return { success: "Settings saved." };
}
