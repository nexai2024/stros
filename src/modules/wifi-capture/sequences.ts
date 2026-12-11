/**
 * wifi-capture module — rebooking sequence scheduler.
 *
 * Steps: thank_you (+1 day), rebook_1 (+180 days), rebook_2 (+305 days) and
 * review_request (+3 days, optional). Each entry is a WifiSequence row; the
 * cron route processes them.
 */

import { db } from "@/prisma/db";

export const MODULE_ID = "wifi-capture";

// Never schedule a step in the past. A checkout date from iCal can be months
// old, and a thank-you email sent at once is still better than one queued for
// a date that already passed.
const MIN_LEAD_MS = 60 * 60 * 1000;

export async function scheduleWifiSequence({
  guestId,
  wifiPageId,
  stayId,
  checkoutDate,
}: {
  guestId: string;
  wifiPageId: string;
  stayId?: string;
  checkoutDate?: Date;
}) {
  const page = await db.orm.public.WifiPage.where({ id: wifiPageId }).first();
  if (!page) return;

  const guest = await db.orm.public.Guest.where({ id: guestId }).first();
  if (!guest || guest.optOutAt) return;

  // A paused property keeps its data but sends no automated email.
  const property = await db.orm.public.Property.where({
    id: page.propertyId,
  }).first();
  if (!property?.isActive) return;

  const base = checkoutDate ?? new Date();

  const steps: { step: string; days: number }[] = [
    { step: "thank_you", days: page.seqThankYouDays },
    { step: "rebook_1", days: page.seqRebook1Days },
    { step: "rebook_2", days: page.seqRebook2Days },
  ];

  if (page.reviewRequestEnabled) {
    steps.push({ step: "review_request", days: page.seqReviewDays });
  }

  const earliest = Date.now() + MIN_LEAD_MS;

  for (const { step, days } of steps) {
    const scheduledAt = new Date(base);
    scheduledAt.setDate(scheduledAt.getDate() + days);
    if (scheduledAt.getTime() < earliest) {
      scheduledAt.setTime(earliest);
    }

    // Don't double-schedule if a sequence entry already exists.
    const existing = await db.orm.public.WifiSequence.where({
      wifiPageId,
      guestId,
      step,
    }).first();

    if (!existing) {
      await db.orm.public.WifiSequence.create({
        wifiPageId,
        guestId,
        stayId: stayId ?? null,
        step,
        scheduledAt,
        status: "pending",
        sentAt: null,
      });
    }
  }
}

export async function getDueSequences() {
  return db.orm.public.WifiSequence.where({ status: "pending" })
    .where((s) => s.scheduledAt.lte(new Date()))
    .all();
}
