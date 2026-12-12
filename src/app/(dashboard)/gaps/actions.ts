"use server";

import { redirect } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import { sendSms } from "@/lib/sms";
import {
  ensureUnsubscribeToken,
  unsubscribeUrl,
} from "@/lib/guest-token";
import { resolveOrgGuestBaseUrl } from "@/lib/guest-url";
import { startOfUtcDay } from "@/lib/occupancy";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseDay(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDay(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export async function sendGapOfferAction(formData: FormData) {
  const { org } = await requireManager();

  const propertyId = String(formData.get("propertyId") ?? "");
  const gap = String(formData.get("gap") ?? "");
  const subject = String(formData.get("subject") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  const channel = String(formData.get("channel") ?? "email"); // email | sms | both
  const [startRaw, endRaw] = gap.split("|");

  const start = parseDay(startRaw ?? "");
  const end = parseDay(endRaw ?? "");

  if (!propertyId || !subject || !message || !start || !end || end <= start) {
    redirect(`/gaps?propertyId=${encodeURIComponent(propertyId)}&error=missing`);
  }

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) redirect("/gaps?error=missing");

  const [stays, bookings] = await Promise.all([
    db.orm.public.Stay.where({ propertyId: property.id, status: "confirmed" }).all(),
    db.orm.public.Booking.where({ propertyId: property.id }).all(),
  ]);

  const clash = [
    ...stays.map((s) => ({ start: s.checkIn, end: s.checkOut })),
    ...bookings
      .filter((b) => b.status !== "cancelled")
      .map((b) => ({ start: b.checkIn, end: b.checkOut })),
  ].some(
    (interval) =>
      startOfUtcDay(interval.start) < end && startOfUtcDay(interval.end) > start
  );

  if (clash) {
    redirect(`/gaps?propertyId=${encodeURIComponent(property.id)}&error=missing`);
  }

  const guests = await db.orm.public.Guest.where({ organizationId: org.id }).all();
  const recipients = guests.filter((g) => !g.optOutAt).slice(0, 200);

  const baseOrigin = await resolveOrgGuestBaseUrl(org);
  let sent = 0;
  let failed = 0;
  const dateLabel = `${formatDay(start)} to ${formatDay(end)}`;

  for (const guest of recipients) {
    const firstName = guest.firstName ?? "there";

    if ((channel === "email" || channel === "both") && guest.email) {
      const token = await ensureUnsubscribeToken(guest.id);
      const optOut = token ? unsubscribeUrl(token) : "#";
      const html = `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#0f172a">
          <p>Hi ${escapeHtml(firstName)},</p>
          <p><strong>${dateLabel}</strong> is open at <strong>${escapeHtml(property.name)}</strong>. Past guests get first pick.</p>
          <div style="white-space:pre-wrap">${escapeHtml(message)}</div>
          <p style="margin:24px 0">
            <a href="${baseOrigin}/w/${property.slug}/repeat-stay?email=${encodeURIComponent(guest.email)}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">Request ${dateLabel}</a>
          </p>
          <p style="color:#64748b;font-size:12px;margin-top:32px">
            You get this email because you stayed with us.
            <a href="${optOut}" style="color:#64748b">Unsubscribe</a>.
          </p>
        </div>`;

      const result = await sendEmail({
        to: guest.email,
        subject,
        html,
        organizationId: org.id,
        guestId: guest.id,
        sourceModule: "gap-offer",
        replyTo: process.env.RESEND_REPLY_TO,
      });
      if (result.success) sent++;
      else failed++;
    }

    if ((channel === "sms" || channel === "both") && guest.phone) {
      const smsRes = await sendSms({
        to: guest.phone,
        body: `${property.name}: ${dateLabel} just opened! ${message.slice(0, 160)} ${baseOrigin}/book/${property.slug}`,
        organizationId: org.id,
        guestId: guest.id,
        sourceModule: "gap-offer-sms",
      });
      if (smsRes.success) sent++;
      else failed++;
    }
  }

  redirect(
    `/gaps?propertyId=${encodeURIComponent(property.id)}&sent=${sent}&failed=${failed}`
  );
}
