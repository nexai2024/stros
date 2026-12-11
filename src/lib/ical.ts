/**
 * iCal sync engine — polls an Airbnb/VRBO iCal URL and upserts Stay records.
 * No partner API approval required; every listing has a free iCal feed.
 */

import { db } from "@/prisma/db";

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

    const parseDate = (raw: string): Date => {
      // Handle DTSTART;VALUE=DATE:20240101 and DTSTART:20240101T150000Z
      const digits = raw.replace(/[^0-9]/g, "");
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
    headers: { "User-Agent": "STR-OS/1.0" },
    next: { revalidate: 0 },
  });

  if (!response.ok) throw new Error(`iCal fetch failed: ${response.status}`);

  const raw = await response.text();
  const events = parseIcal(raw);
  let upserted = 0;

  for (const event of events) {
    if (event.status === "CANCELLED") continue;

    const existing = await db.orm.public.Stay.where({
      propertyId,
      externalId: event.uid,
    }).first();

    if (existing) {
      await db.orm.public.Stay.where({ id: existing.id }).update({
        checkIn: event.dtstart,
        checkOut: event.dtend,
        status: "confirmed",
      });
    } else {
      await db.orm.public.Stay.create({
        organizationId: property.organizationId,
        propertyId,
        checkIn: event.dtstart,
        checkOut: event.dtend,
        channel: detectChannel(event.summary),
        status: "confirmed",
        externalId: event.uid,
        guestId: null,
      });
    }
    upserted++;
  }

  await db.orm.public.Property.where({ id: propertyId }).update({
    lastIcalSync: new Date(),
  });

  return upserted;
}

function detectChannel(summary: string): string {
  const s = summary.toLowerCase();
  if (s.includes("airbnb")) return "airbnb";
  if (s.includes("vrbo") || s.includes("homeaway")) return "vrbo";
  return "other";
}
