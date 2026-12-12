import { NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  let dbOk = false;

  try {
    await db.orm.public.Organization.aggregate((a) => ({ count: a.count() }));
    dbOk = true;
  } catch (err) {
    logger.error("health", "Database connectivity check failed", { err });
  }

  const checks = {
    database: dbOk,
    authSecret: Boolean(process.env.BETTER_AUTH_SECRET),
    email: Boolean(process.env.RESEND_API_KEY),
    stripe: Boolean(process.env.STRIPE_SECRET_KEY),
    cronSecret: Boolean(process.env.CRON_SECRET),
  };

  const healthy = checks.database && checks.authSecret;

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      latencyMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
      checks,
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
