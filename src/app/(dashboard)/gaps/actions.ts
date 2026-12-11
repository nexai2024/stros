"use server";

import { redirect } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import {
  ensureUnsubscribeToken,
  unsubscribeUrl,
  appBaseUrl,
} from "@/lib/guest-token";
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
  if (!property) {
    redirect("/gaps?error=missing");
  }

  // Guard against a gap that was booked after the page loaded.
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
  const recipients = guests.filter((g) => g.email && !g.optOutAt).slice(0, 200);

  let sent = 0;
  let failed = 0;

  for (const guest of recipients) {
    if (!guest.email) continue;

    const token = await ensureUnsubscribeToken(guest.id);
    const optOut = token ? unsubscribeUrl(token) : "#";
    const firstName = guest.firstName ?? "there";
    const dateLabel = `${formatDay(start)} to ${formatDay(end)}`;

    const html = `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#111">
        <p>Hi ${escapeHtml(firstName)},</p>
        <p><strong>${dateLabel}</strong> is open at <strong>${escapeHtml(property.name)}</strong>. Past guests get first pick.</p>
        <div style="white-space:pre-wrap">${escapeHtml(message)}</div>
        <p style="margin:24px 0">
          <a href="${appBaseUrl()}/w/${property.slug}/repeat-stay?email=${encodeURIComponent(guest.email)}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">Request ${dateLabel}</a>
        </p>
        <p style="color:#888;font-size:12px;margin-top:32px">
          You get this email because you stayed with us.
          <a href="${optOut}" style="color:#888">Unsubscribe</a>.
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

    result.success ? sent++ : failed++;
  }

  redirect(
    `/gaps?propertyId=${encodeURIComponent(property.id)}&sent=${sent}&failed=${failed}`
  );
}
