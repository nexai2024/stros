/**
 * iCal sync engine — polls Airbnb/VRBO iCal URLs, upserts Stay records,
 * auto-generates turnover tasks on new checkouts, notifies waitlisted guests
 * when cancelled dates re-open, and generates outbound `.ics` feeds for
 * confirmed Roomkey direct bookings.
 */

import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import { guestUrl } from "@/lib/guest-url";

interface ICalEvent {
  uid: string;
  summary: string;
  dtstart: Date;
  dtend: Date;
  status: string;
}

export function parseIcal(raw: string): ICalEvent[] {
  const events: ICalEvent[] = [];
  const blocks = raw.split("BEGIN:VEVENT");

  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i];
    const get = (key: string) => {
      const match = block.match(new RegExp(`${key}[^:]*:([^\\r\\n]+)`));
      return match?.[1]?.trim() ?? "";
    };

    const uid = get("UID");
    const summary = get("SUMMARY");
    const status = get("STATUS") || "CONFIRMED";

    const parseDate = (val: string): Date => {
      const digits = val.replace(/[^0-9]/g, "");
      const y = digits.slice(0, 4);
      const m = digits.slice(4, 6);
      const d = digits.slice(6, 8);
      return new Date(`${y}-${m}-${d}T12:00:00Z`);
    };

    const dtstartRaw = get("DTSTART");
    const dtendRaw = get("DTEND");

    if (!uid || !dtstartRaw || !dtendRaw) continue;

    events.push({
      uid,
      summary,
      dtstart: parseDate(dtstartRaw),
      dtend: parseDate(dtendRaw),
      status: status.toUpperCase(),
    });
  }

  return events;
}

export async function syncPropertyIcal(propertyId: string): Promise<number> {
  const property = await db.orm.public.Property.where({
    id: propertyId,
  }).first();

  if (!property?.icalUrl) return 0;

  const response = await fetch(property.icalUrl, {
    headers: { "User-Agent": "Roomkey/1.0" },
    next: { revalidate: 0 },
  });

  if (!response.ok) throw new Error(`iCal fetch failed: ${response.status}`);

  const raw = await response.text();
  const events = parseIcal(raw);
  const seenUids = new Set<string>();
  let upserted = 0;

  const defaultChecklist = property.turnoverChecklist
    ? JSON.stringify(
        property.turnoverChecklist
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((item) => ({ item, done: false }))
      )
    : null;

  for (const event of events) {
    if (event.status === "CANCELLED") continue;
    seenUids.add(event.uid);

    const existing = await db.orm.public.Stay.where({
      propertyId,
      externalId: event.uid,
    }).first();

    let stayId: string;
    if (existing) {
      stayId = existing.id;
      await db.orm.public.Stay.where({ id: existing.id }).update({
        checkIn: event.dtstart,
        checkOut: event.dtend,
        status: "confirmed",
      });
    } else {
      const created = await db.orm.public.Stay.create({
        organizationId: property.organizationId,
        propertyId,
        checkIn: event.dtstart,
        checkOut: event.dtend,
        channel: detectChannel(event.summary),
        status: "confirmed",
        externalId: event.uid,
        guestId: null,
      });
      stayId = created.id;
    }

    // Auto-create a turnover task for upcoming checkouts if one does not exist.
    if (event.dtend > new Date()) {
      const existingTask = await db.orm.public.Task.where({
        propertyId,
        stayId,
      }).first();

      if (!existingTask) {
        await db.orm.public.Task.create({
          organizationId: property.organizationId,
          propertyId,
          stayId,
          title: `Turnover clean — ${property.name}`,
          notes: `Auto-generated from ${detectChannel(event.summary)} checkout.`,
          checklistJson: defaultChecklist,
          dueDate: event.dtend,
          status: "open",
        });
      }
    }

    upserted++;
  }

  // Detect stays that disappeared from the feed (cancellations) and notify waitlist.
  const existingStays = await db.orm.public.Stay.where({
    propertyId,
    status: "confirmed",
  }).all();

  const cancelledNow = existingStays.filter(
    (s) => s.externalId && !seenUids.has(s.externalId) && s.checkOut > new Date()
  );

  for (const stay of cancelledNow) {
    await db.orm.public.Stay.where({ id: stay.id }).update({
      status: "cancelled",
    });
  }

  if (cancelledNow.length > 0) {
    await notifyMatchingWaitlist(property.id);
  }

  await db.orm.public.Property.where({ id: propertyId }).update({
    lastIcalSync: new Date(),
  });

  return upserted;
}

export async function notifyMatchingWaitlist(propertyId: string) {
  const property = await db.orm.public.Property.where({ id: propertyId }).first();
  if (!property) return;

  const org = await db.orm.public.Organization.where({
    id: property.organizationId,
  }).first();
  if (!org) return;

  const [waiting, stays, bookings] = await Promise.all([
    db.orm.public.WaitlistEntry.where({ propertyId, status: "waiting" }).all(),
    db.orm.public.Stay.where({ propertyId, status: "confirmed" }).all(),
    db.orm.public.Booking.where({ propertyId }).all(),
  ]);

  const busy = [
    ...stays.map((s) => ({ start: s.checkIn, end: s.checkOut })),
    ...bookings
      .filter((b) => b.status !== "cancelled")
      .map((b) => ({ start: b.checkIn, end: b.checkOut })),
  ];

  for (const entry of waiting) {
    const overlaps = busy.some(
      (b) => entry.checkIn < b.end && entry.checkOut > b.start
    );
    if (overlaps) continue;

    const bookLink = guestUrl(org, `/w/${property.slug}/book`);
    await sendEmail({
      to: entry.email,
      subject: `Dates just opened at ${property.name}!`,
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
          <h2>Good news${entry.name ? `, ${entry.name}` : ""}!</h2>
          <p>The dates you were waiting for at <strong>${property.name}</strong> (${entry.checkIn.toLocaleDateString()} – ${entry.checkOut.toLocaleDateString()}) just opened up.</p>
          <p style="margin:24px 0">
            <a href="${bookLink}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">Book direct now</a>
          </p>
        </div>`,
      organizationId: property.organizationId,
      sourceModule: "waitlist",
    });

    await db.orm.public.WaitlistEntry.where({ id: entry.id }).update({
      status: "notified",
      notifiedAt: new Date(),
    });
  }
}

function icsDate(d: Date): string {
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

export function buildPropertyIcalFeed(
  propertyName: string,
  bookings: { id: string; checkIn: Date; checkOut: Date; name: string }[]
): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Roomkey//Direct Bookings//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${propertyName} (Roomkey Direct)`,
  ];

  for (const b of bookings) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:roomkey-booking-${b.id}@roomkey.app`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
      `DTSTART;VALUE=DATE:${icsDate(new Date(b.checkIn))}`,
      `DTEND;VALUE=DATE:${icsDate(new Date(b.checkOut))}`,
      `SUMMARY:Direct Booking - ${b.name}`,
      "STATUS:CONFIRMED",
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

function detectChannel(summary: string): string {
  const s = summary.toLowerCase();
  if (s.includes("airbnb")) return "airbnb";
  if (s.includes("vrbo") || s.includes("homeaway")) return "vrbo";
  return "other";
}
