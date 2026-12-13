import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import { resolveOrgGuestBaseUrl } from "@/lib/guest-url";
import { emailFooter, emailHeader } from "@/lib/email-brand";
import { nightsBetween } from "@/lib/occupancy";

/**
 * Monthly owner report: the QR loop results for the past month.
 * Call it once a month from a cron job with the CRON_SECRET bearer.
 */

function startOfUtcMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function addMonths(date: Date, months: number): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1)
  );
}

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  }
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const monthStart = addMonths(startOfUtcMonth(new Date()), -1);
  const monthEnd = addMonths(monthStart, 1);
  const monthLabel = monthStart.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const inWindow = (value: Date | string) => {
    const time = new Date(value).getTime();
    return time >= monthStart.getTime() && time < monthEnd.getTime();
  };

  // Every workspace with at least one property.
  const properties = await db.orm.public.Property.where((p) => p.isActive.eq(true)).all();
  const orgIds = [...new Set(properties.map((p) => p.organizationId))];

  let sent = 0;
  const skipped: string[] = [];

  for (const orgId of orgIds) {
    const org = await db.orm.public.Organization.where({ id: orgId }).first();
    if (!org) {
      skipped.push(orgId);
      continue;
    }

    const owners = await db.orm.public.Member.where({
      organizationId: orgId,
      role: "owner",
    }).all();
    const users = await Promise.all(
      owners.map((m) => db.orm.public.User.where({ id: m.userId }).first())
    );
    const recipients = users.filter((u): u is NonNullable<typeof u> =>
      Boolean(u?.email)
    );
    if (recipients.length === 0) {
      skipped.push(orgId);
      continue;
    }

    const orgProperties = properties.filter((p) => p.organizationId === orgId);
    const propertyIds = orgProperties.map((p) => p.id);
    const rateFor = (propertyId: string) =>
      orgProperties.find((p) => p.id === propertyId)?.nightlyRate ?? 0;

    const scans = propertyIds.length
      ? await db.orm.public.WifiScan.where((s) => s.propertyId.in(propertyIds))
          .where((s) => s.converted.eq(true))
          .all()
      : [];
    const monthScans = scans.filter((s) => inWindow(s.createdAt));
    const qrGuests = new Set(
      monthScans.map((s) => s.guestId).filter((id): id is string => Boolean(id))
    ).size;

    const monthGuests = (
      await db.orm.public.Guest.where({ organizationId: orgId }).all()
    ).filter((g) => inWindow(g.createdAt)).length;

    const [allStays, allBookings] = await Promise.all([
      db.orm.public.Stay.where({ organizationId: orgId, status: "confirmed" }).all(),
      db.orm.public.Booking.where({ organizationId: orgId }).all(),
    ]);

    const monthBookings = allBookings.filter(
      (b) => b.status !== "cancelled" && inWindow(b.createdAt)
    );
    const confirmed = monthBookings.filter((b) => b.status === "confirmed");

    // A booking is a repeat when the guest stayed before this booking.
    const repeatBookings = confirmed.filter((b) =>
      allStays.some(
        (s) =>
          s.guestId &&
          s.guestId === b.guestId &&
          new Date(s.checkIn).getTime() < new Date(b.checkIn).getTime()
      )
    );

    const repeatNights = repeatBookings.reduce(
      (sum, b) => sum + nightsBetween(new Date(b.checkIn), new Date(b.checkOut)),
      0
    );
    const feesSaved = Math.round(
      repeatBookings.reduce((sum, b) => {
        const nights = nightsBetween(new Date(b.checkIn), new Date(b.checkOut));
        return sum + nights * rateFor(b.propertyId) * 0.15;
      }, 0)
    );

    const deposits = confirmed.reduce((sum, b) => sum + b.depositAmount, 0);
    const base = await resolveOrgGuestBaseUrl(org);

    const html = `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#1B2A4A">
        ${emailHeader(base)}
        <h2 style="margin:0 0 4px">Your month at ${org.name}</h2>
        <p style="color:#5B6B85;margin:0 0 16px">${monthLabel} in one look.</p>
        <table style="border-collapse:collapse;margin:16px 0">
          <tr><td style="padding:4px 16px 4px 0;color:#5B6B85">New QR guests</td><td><strong>${qrGuests}</strong></td></tr>
          <tr><td style="padding:4px 16px 4px 0;color:#5B6B85">New guest records</td><td><strong>${monthGuests}</strong></td></tr>
          <tr><td style="padding:4px 16px 4px 0;color:#5B6B85">Repeat direct bookings</td><td><strong>${repeatBookings.length}</strong> (${repeatNights} nights)</td></tr>
          <tr><td style="padding:4px 16px 4px 0;color:#5B6B85">Direct bookings</td><td><strong>${confirmed.length}</strong></td></tr>
          <tr><td style="padding:4px 16px 4px 0;color:#5B6B85">Deposits taken</td><td><strong>${money.format(deposits / 100)}</strong></td></tr>
          <tr><td style="padding:4px 16px 4px 0;color:#5B6B85">OTA fees saved (est.)</td><td><strong>${money.format(feesSaved / 100)}</strong></td></tr>
        </table>
        <p style="margin:24px 0">
          <a href="${base}/statement" style="display:inline-block;background:#1B2A4A;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">Open the owner statement</a>
        </p>
        <p style="color:#5B6B85;font-size:13px">The fee saving uses a 15% OTA fee on repeat nights. It is an estimate.</p>
        ${emailFooter(base)}
      </div>`;

    const results = await Promise.all(
      recipients.map((owner) =>
        sendEmail({
          to: owner.email,
          subject: `Your ${monthLabel} at ${org.name}: ${qrGuests} QR guest${qrGuests === 1 ? "" : "s"}, ${repeatBookings.length} repeat booking${repeatBookings.length === 1 ? "" : "s"}`,
          html,
          organizationId: org.id,
          sourceModule: "monthly-report",
        })
      )
    );

    if (results.some((r) => r.success)) sent++;
    else skipped.push(orgId);
  }

  return NextResponse.json({
    month: monthLabel,
    orgs: orgIds.length,
    sent,
    skipped: skipped.length,
  });
}
