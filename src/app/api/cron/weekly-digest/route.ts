import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import { orgGuestBaseUrl } from "@/lib/guest-url";

/**
 * Weekly host digest: scans, emails captured and open requests for the last
 * seven days. Call it once a week from a cron job with the CRON_SECRET bearer.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  }
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  // Every org that already existed a week ago, so new signups wait one week.
  const orgs = await db.orm.public.Organization.where((o) => o.createdAt.lte(since)).all();

  let sent = 0;
  const skipped: string[] = [];

  for (const org of orgs) {
    const ownerMember = await db.orm.public.Member.where({
      organizationId: org.id,
      role: "owner",
    }).first();
    const owner = ownerMember
      ? await db.orm.public.User.where({ id: ownerMember.userId }).first()
      : null;
    if (!owner?.email) {
      skipped.push(org.id);
      continue;
    }

    const properties = await db.orm.public.Property.where({
      organizationId: org.id,
    }).all();
    const propertyIds = properties.map((p) => p.id);

    let scans = 0;
    let captures = 0;
    if (propertyIds.length > 0) {
      scans = (
        await db.orm.public.WifiScan.where((s) => s.propertyId.in(propertyIds))
          .where((s) => s.createdAt.gte(since))
          .aggregate((a) => ({ count: a.count() }))
      ).count;
      captures = (
        await db.orm.public.WifiScan.where((s) => s.propertyId.in(propertyIds))
          .where((s) => s.converted.eq(true))
          .where((s) => s.createdAt.gte(since))
          .aggregate((a) => ({ count: a.count() }))
      ).count;
    }

    const newGuests = (
      await db.orm.public.Guest.where({ organizationId: org.id })
        .where((g) => g.createdAt.gte(since))
        .aggregate((a) => ({ count: a.count() }))
    ).count;

    const openRequests = (
      await db.orm.public.RepeatInquiry.where({
        organizationId: org.id,
        status: "new",
      }).aggregate((a) => ({ count: a.count() }))
    ).count;

    const newBookings = (
      await db.orm.public.Booking.where({ organizationId: org.id })
        .where((b) => b.createdAt.gte(since))
        .aggregate((a) => ({ count: a.count() }))
    ).count;

    const base = orgGuestBaseUrl(org);
    const rate = scans > 0 ? Math.round((captures / scans) * 100) : 0;

    const result = await sendEmail({
      to: owner.email,
      subject: `Your week at ${org.name}: ${captures} guest email${captures === 1 ? "" : "s"} captured`,
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#111">
          <h2>Your week at ${org.name}</h2>
          <p>Here is what the Wi-Fi QR loop did in the last seven days.</p>
          <table style="border-collapse:collapse;margin:16px 0">
            <tr><td style="padding:4px 16px 4px 0;color:#666">QR scans</td><td><strong>${scans}</strong></td></tr>
            <tr><td style="padding:4px 16px 4px 0;color:#666">Emails captured</td><td><strong>${captures}</strong> (${rate}% of scans)</td></tr>
            <tr><td style="padding:4px 16px 4px 0;color:#666">New guests</td><td><strong>${newGuests}</strong></td></tr>
            <tr><td style="padding:4px 16px 4px 0;color:#666">Open repeat requests</td><td><strong>${openRequests}</strong></td></tr>
            <tr><td style="padding:4px 16px 4px 0;color:#666">New direct bookings</td><td><strong>${newBookings}</strong></td></tr>
          </table>
          <p style="margin:24px 0">
            <a href="${base}/dashboard" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">Open the dashboard</a>
          </p>
          <p style="color:#888;font-size:12px">You get this email each week as the workspace owner.</p>
        </div>`,
      organizationId: org.id,
      sourceModule: "weekly-digest",
    });

    if (result.success) sent++;
    else skipped.push(org.id);
  }

  return NextResponse.json({ orgs: orgs.length, sent, skipped: skipped.length });
}
