"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { appUrl, auth } from "@/lib/auth";

export async function forgotPasswordAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").toLowerCase().trim();

  if (email) {
    try {
      await auth.api.requestPasswordReset({
        body: {
          email,
          redirectTo: `${appUrl()}/reset-password`,
        },
        headers: await headers(),
      });
    } catch {
      // Do not leak errors or account existence to the form.
    }
  }

  redirect("/forgot-password?sent=1");
}
