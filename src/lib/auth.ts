/**
 * Better Auth server configuration and app-level session/role helpers for Roomkey.
 */

import { dash } from "@better-auth/infra";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { Pool } from "pg";
import { cache } from "react";
import { db } from "@/prisma/db";
import { getEnvAppUrl } from "@/lib/app-url";
import { logger } from "@/lib/logger";

const SESSION_TTL_DAYS = 30;
const RESET_TTL_SECONDS = 60 * 60; // 1 hour

export function appUrl() {
  return getEnvAppUrl();
}

// Singleton pg.Pool — avoids leaking connections during Next.js hot reload in dev.
// Uses an unreachable placeholder when DATABASE_URL is unset so Worker isolates
// do not crash at import time.
const globalForAuthPool = globalThis as unknown as {
  _authPool: Pool | undefined;
};

const authPool =
  globalForAuthPool._authPool ??
  new Pool({
    connectionString:
      process.env.DATABASE_URL ??
      "postgresql://unset:unset@127.0.0.1:1/unset",
  });

if (process.env.NODE_ENV !== "production") {
  globalForAuthPool._authPool = authPool;
}

async function sendPasswordResetEmail(email: string, token: string) {
  const link = `${appUrl()}/reset-password/${token}`;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    // Local dev without email: log reset link so you can still sign in.
    logger.info("auth", "Password reset link (RESEND_API_KEY not set)", { link });
    return;
  }

  const { Resend } = await import("resend");
  const resend = new Resend(apiKey);

  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL ?? "noreply@mail.roomkey.app",
    to: email,
    subject: "Reset your password",
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#111">
        <h2>Reset your password</h2>
        <p>Use the button below to choose a new password. The link works for one hour.</p>
        <p style="margin:24px 0">
          <a href="${link}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">Choose a new password</a>
        </p>
        <p style="color:#888;font-size:12px">If you did not ask for this, ignore the email. Your password stays the same.</p>
      </div>`,
  });
}

export const auth = betterAuth({
  database: authPool,
  baseURL: appUrl(),
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: (request) => {
    const origins = new Set<string>([appUrl()]);
    const originHeader = request?.headers.get("origin");
    const hostHeader =
      request?.headers.get("x-forwarded-host") ?? request?.headers.get("host");
    if (hostHeader) {
      const cleanHost = hostHeader.split(",")[0].trim();
      const proto =
        request?.headers.get("x-forwarded-proto")?.split(",")[0].trim() ??
        "https";
      origins.add(`${proto}://${cleanHost}`);
    }
    if (originHeader && process.env.NODE_ENV !== "production") {
      origins.add(originHeader);
    }
    return [...origins];
  },
  // Map Better Auth core tables to the PascalCase tables defined in src/prisma/contract.prisma.
  user: { modelName: "User" },
  session: {
    modelName: "Session",
    expiresIn: 60 * 60 * 24 * SESSION_TTL_DAYS,
    updateAge: 60 * 60 * 24,
  },
  account: { modelName: "Account" },
  verification: { modelName: "Verification" },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    resetPasswordTokenExpiresIn: RESET_TTL_SECONDS,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, token }) => {
      try {
        await sendPasswordResetEmail(user.email, token);
      } catch (err) {
        logger.error("auth", "Failed to send password reset email", { err });
      }
    },
  },
  // nextCookies must be the last plugin so Server Actions can set/clear cookies.
  plugins: [dash({
      apiKey: process.env.BETTER_AUTH_API_KEY,
    }), nextCookies()],
});

// ─── Session & Membership Helpers ────────────────────────────────────────────

export const getSession = cache(async () => {
  const result = await auth.api.getSession({
    headers: await headers(),
  });
  return result?.session ?? null;
});

export const getCurrentUser = cache(async () => {
  const result = await auth.api.getSession({
    headers: await headers(),
  });
  return result?.user ?? null;
});

export const getCurrentMembership = cache(async () => {
  const user = await getCurrentUser();
  if (!user) return null;

  const member = await db.orm.public.Member.where({ userId: user.id })
    .orderBy((m) => m.createdAt.asc())
    .first();
  if (!member) return null;

  const org = await db.orm.public.Organization.where({
    id: member.organizationId,
  }).first();
  if (!org) return null;

  return { member, org };
});

// ─── Validation Helpers ──────────────────────────────────────────────────────

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must contain a letter and a number.";
  }
  return null;
}

// ─── Guards ──────────────────────────────────────────────────────────────────

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    const { redirect } = await import("next/navigation");
    redirect("/login");
  }
  return user;
}

type Membership = NonNullable<Awaited<ReturnType<typeof getCurrentMembership>>>;

export async function requireMembership(): Promise<{
  member: Membership["member"];
  org: Membership["org"];
}> {
  const membership = await getCurrentMembership();
  if (!membership) {
    const { redirect } = await import("next/navigation");
    redirect("/login");
    throw new Error("Redirecting to login");
  }
  return membership;
}

// ─── Roles ───────────────────────────────────────────────────────────────────
// owner: full access. cohost: everything except team and billing settings.
// cleaner: tasks and calendar only, no guest data.

export type Role = "owner" | "cohost" | "cleaner";

export function canManage(role: string) {
  return role === "owner" || role === "cohost";
}

export async function requireManager() {
  const membership = await requireMembership();
  if (!canManage(membership.member.role)) {
    const { redirect } = await import("next/navigation");
    redirect("/tasks");
  }
  return membership;
}

export async function requireOwner() {
  const membership = await requireMembership();
  if (membership.member.role !== "owner") {
    const { redirect } = await import("next/navigation");
    redirect("/dashboard");
  }
  return membership;
}

// Only allow same-site paths after login: "/properties" yes, "//evil.com" no.
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string") return "/dashboard";
  if (!value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  if (value.startsWith("/login") || value.startsWith("/register")) {
    return "/dashboard";
  }
  return value;
}
