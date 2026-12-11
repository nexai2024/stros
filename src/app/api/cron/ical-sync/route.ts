import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { syncPropertyIcal } from "@/lib/ical";
import { sendEmail } from "@/lib/messaging";
import { createDepositSession, stripeConfigured } from "@/lib/stripe";
import { guestUrl } from "@/lib/guest-url";

/**
 * Background operations cron:
 * 1. Syncs every active property's iCal feed (auto-generating turnover tasks & waitlist alerts).
 * 2. Sends balance-due reminders for confirmed bookings with unpaid balance due within 7 days.
 * 3. Sends 48-hour pre-arrival guide & morning-after mid-stay pulse emails for direct bookings.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  }
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const properties = await db.orm.public.Property.where({ isActive: true }).all();
  let syncedProperties = 0;
  let syncedStays = 0;

  for (const prop of properties) {
    if (!prop.icalUrl) continue;
    try {
      const count = await syncPropertyIcal(prop.id);
      syncedProperties++;
      syncedStays += count;
    } catch (err) {
      console.warn(`[cron/ical-sync] Failed for ${prop.id}:`, err);
    }
  }

  const now = new Date();
  const in7Days = new Date(now.getTime() + 7 * 86_400_000);
  const in48Hours = new Date(now.getTime() + 48 * 3_600_000);
  const ago24Hours = new Date(now.getTime() - 24 * 3_600_000);

  const bookings = await db.orm.public.Booking.where({ status: "confirmed" }).all();
  const propMap = new Map(properties.map((p) => [p.id, p]));
  const orgs = await db.orm.public.Organization.all();
  const orgMap = new Map(orgs.map((o) => [o.id, o]));
  const wifiPages = await db.orm.public.WifiPage.all();
  const wifiByProp = new Map(wifiPages.map((w) => [w.propertyId, w]));

  let balanceReminders = 0;
  let preArrivalSent = 0;
  let midStaySent = 0;

  for (const b of bookings) {
    const property = propMap.get(b.propertyId);
    const org = orgMap.get(b.organizationId);
    if (!property || !org) continue;
    const wifiPage = wifiByProp.get(property.id);

    // 1. Balance reminder if balance > 0, unpaid, and check-in within 7 days.
    if (b.balanceAmount > 0 && !b.balancePaidAt && b.checkIn > now && b.checkIn <= in7Days) {
      const existing = await db.orm.public.OutboundMessage.where({
        organizationId: b.organizationId,
        to: b.email,
        sourceModule: `balance-reminder-${b.id}`,
      }).first();

      if (!existing) {
        let payUrl = guestUrl(org, `/w/${property.slug}/book`);
        if (stripeConfigured()) {
          try {
            const session = await createDepositSession({
              bookingId: b.id,
              amount: b.balanceAmount,
              productName: `${property.name} — Remaining Balance`,
              customerEmail: b.email,
              successUrl: guestUrl(org, `/w/${property.slug}/book?paid=balance`),
              cancelUrl: guestUrl(org, `/w/${property.slug}/book`),
              paymentType: "balance",
            });
            payUrl = session.url;
          } catch {
            // Fall back to booking page link
          }
        }

        await sendEmail({
          to: b.email,
          subject: `Remaining balance due for your stay at ${property.name}`,
          html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
            <h2>Almost time for ${property.name}!</h2>
            <p>Hi ${b.name}, your remaining balance of <strong>$${(b.balanceAmount / 100).toFixed(2)}</strong> is due before check-in on ${b.checkIn.toLocaleDateString()}.</p>
            <p style="margin:24px 0"><a href="${payUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">Pay remaining balance</a></p>
          </div>`,
          organizationId: b.organizationId,
          guestId: b.guestId ?? undefined,
          sourceModule: `balance-reminder-${b.id}`,
        });
        balanceReminders++;
      }
    }

    // 2. Pre-arrival guide (48h before check-in).
    if (wifiPage?.preArrivalEnabled && b.checkIn > now && b.checkIn <= in48Hours) {
      const existing = await db.orm.public.OutboundMessage.where({
        organizationId: b.organizationId,
        to: b.email,
        sourceModule: `pre-arrival-${b.id}`,
      }).first();

      if (!existing) {
        const guideUrl = guestUrl(org, `/w/${property.slug}/guide`);
        await sendEmail({
          to: b.email,
          subject: `Check-in details for ${property.name}`,
          html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
            <h2>We're excited to host you at ${property.name}!</h2>
            <p>Check-in starts at <strong>${property.checkInTime}</strong>.${b.doorCode ? ` Your personal door code is <strong style="font-family:monospace;font-size:18px">${b.doorCode}</strong>.` : ""}</p>
            <p style="margin:24px 0"><a href="${guideUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">Open Guest Guide</a></p>
          </div>`,
          organizationId: b.organizationId,
          guestId: b.guestId ?? undefined,
          sourceModule: `pre-arrival-${b.id}`,
        });
        preArrivalSent++;
      }
    }

    // 3. Morning-after mid-stay pulse check.
    if (wifiPage?.midStayPulseEnabled && b.checkIn <= ago24Hours && b.checkOut > now) {
      const existing = await db.orm.public.OutboundMessage.where({
        organizationId: b.organizationId,
        to: b.email,
        sourceModule: `mid-stay-${b.id}`,
      }).first();

      if (!existing) {
        const reviewUrl = guestUrl(org, `/w/${property.slug}/review`);
        await sendEmail({
          to: b.email,
          subject: `Is everything 5-star at ${property.name}?`,
          html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
            <h2>Hope your first night was wonderful, ${b.name}!</h2>
            <p>Just checking in — if anything at ${property.name} isn't 5-star, let us know right away so we can make it right.</p>
            <p style="margin:24px 0"><a href="${reviewUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">Share quick feedback</a></p>
          </div>`,
          organizationId: b.organizationId,
          guestId: b.guestId ?? undefined,
          sourceModule: `mid-stay-${b.id}`,
        });
        midStaySent++;
      }
    }
  }

  return NextResponse.json({
    syncedProperties,
    syncedStays,
    balanceReminders,
    preArrivalSent,
    midStaySent,
  });
}
