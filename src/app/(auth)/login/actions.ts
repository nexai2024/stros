"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, safeNextPath } from "@/lib/auth";

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").toLowerCase().trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNextPath(formData.get("next"));

  if (!email || !password) redirect("/login?error=invalid");

  try {
    await auth.api.signInEmail({
      body: { email, password },
      headers: await headers(),
    });
  } catch {
    // Generic message to avoid user enumeration.
    redirect("/login?error=invalid");
  }

  redirect(next);
}
