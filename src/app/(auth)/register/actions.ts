"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  auth,
  isValidEmail,
  safeNextPath,
  validatePassword,
} from "@/lib/auth";
import { uniqueSlug } from "@/lib/slugify";
import { db } from "@/prisma/db";
import { logger } from "@/lib/logger";

export async function registerAction(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").toLowerCase().trim();
  const password = String(formData.get("password") ?? "");
  const orgName = String(formData.get("orgName") ?? "").trim();
  // Invite links send a new user here with ?next=/join/<token>.
  const next = safeNextPath(formData.get("next"));

  if (!name || !email || !password || !orgName) {
    redirect("/register?error=missing_fields");
  }

  if (!isValidEmail(email)) redirect("/register?error=invalid_email");

  const passwordError = validatePassword(password);
  if (passwordError) redirect("/register?error=weak_password");

  let userId: string;
  try {
    const result = await auth.api.signUpEmail({
      body: { name, email, password },
      headers: await headers(),
    });
    userId = result.user.id;
  } catch (err) {
    if (err instanceof APIError) {
      const code = String(err.body?.code ?? "");
      if (code.includes("USER_ALREADY_EXISTS") || err.statusCode === 422) {
        redirect("/register?error=email_taken");
      }
    }
    logger.error("auth/register", "Unexpected signUpEmail error", { err });
    redirect("/register?error=server_error");
  }

  const org = await db.orm.public.Organization.create({
    name: orgName,
    slug: uniqueSlug(orgName),
    plan: "free",
    modules: ["wifi-capture"],
  });

  await db.orm.public.Member.create({
    userId,
    organizationId: org.id,
    role: "owner",
  });

  redirect(next);
}
