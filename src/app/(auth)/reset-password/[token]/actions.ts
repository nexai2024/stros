"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, validatePassword } from "@/lib/auth";

export async function resetPasswordAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");

  if (!token || validatePassword(password)) {
    redirect(`/reset-password/${token}?error=weak`);
  }

  try {
    await auth.api.resetPassword({
      body: { newPassword: password, token },
      headers: await headers(),
    });
  } catch {
    redirect("/forgot-password?sent=1&expired=1");
  }

  redirect("/login?reset=1");
}
