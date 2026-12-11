"use server";

import { db } from "@/prisma/db";
import { notifyHostOfInquiry } from "@/modules/wifi-capture/repeat-stay";

export interface RepeatAlternative {
  name: string;
  slug: string;
}

export interface RepeatStayResult {
  success: boolean;
  error?: string;
  datesTaken?: boolean;
  alternatives?: RepeatAlternative[];
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MAX_GUESTS = 16;

function parseDay(value: FormDataEntryValue | null): Date | null {
  if (typeof value !== "string" || !value) return null;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfTodayUtc() {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
}

export async function submitRepeatStayAction(
  formData: FormData
): Promise<RepeatStayResult> {
  const propertyId = String(formData.get("propertyId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").toLowerCase().trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const message = String(formData.get("message") ?? "").trim() || null;
  const rawGuests = Number(formData.get("guests") ?? 2);
  const checkIn = parseDay(formData.get("checkIn"));
  const checkOut = parseDay(formData.get("checkOut"));

  if (!name || !EMAIL_RE.test(email)) {
    return { success: false, error: "Please add your name and a valid email." };
  }

  if (!Number.isFinite(rawGuests) || rawGuests < 1 || rawGuests > MAX_GUESTS) {
    return {
      success: false,
      error: `Choose between 1 and ${MAX_GUESTS} guests.`,
    };
  }

  if (checkIn && checkIn < startOfTodayUtc()) {
    return { success: false, error: "Pick a check-in date from today onward." };
  }

  if (checkIn && checkOut && checkOut <= checkIn) {
    return { success: false, error: "Check-out must be after check-in." };
  }

  const property = await db.orm.public.Property.where({ id: propertyId }).first();
  if (!property || !property.isActive) {
    return { success: false, error: "This property is not available." };
  }

  // Are the dates free? A confirmed stay or a live direct booking wins.
  let datesTaken = false;
  let alternatives: RepeatAlternative[] = [];

  if (checkIn && checkOut) {
    const stayClash = await db.orm.public.Stay.where({
      propertyId: property.id,
      status: "confirmed",
    })
      .where((s) => s.checkIn.lt(checkOut))
      .where((s) => s.checkOut.gt(checkIn))
      .first();

    const liveBookings = await db.orm.public.Booking.where({
      propertyId: property.id,
    }).all();

    const bookingClash = liveBookings.some(
      (b) =>
        b.status !== "cancelled" &&
        new Date(b.checkIn) < checkOut &&
        new Date(b.checkOut) > checkIn
    );

    datesTaken = Boolean(stayClash) || bookingClash;

    if (datesTaken) {
      // Cross-sell: show sibling homes in the same workspace.
      const siblings = await db.orm.public.Property.where({
        organizationId: property.organizationId,
        isActive: true,
      }).all();

      alternatives = siblings
        .filter((p) => p.id !== property.id)
        .slice(0, 3)
        .map((p) => ({ name: p.name, slug: p.slug }));
    }
  }

  const guests = Math.round(rawGuests);

  // The request also captures a real, unmasked guest contact.
  const existingGuest = await db.orm.public.Guest.where({
    organizationId: property.organizationId,
    email,
  }).first();

  const guest =
    existingGuest ??
    (await db.orm.public.Guest.create({
      organizationId: property.organizationId,
      email,
      phone,
      firstName: name,
      lastName: null,
      source: "inquiry",
      otaMasked: false,
    }));

  if (existingGuest && (phone || name) && !existingGuest.firstName) {
    await db.orm.public.Guest.where({ id: existingGuest.id }).update({
      phone: phone ?? existingGuest.phone,
      firstName: name,
    });
  }

  await db.orm.public.RepeatInquiry.create({
    organizationId: property.organizationId,
    propertyId: property.id,
    guestId: guest.id,
    name,
    email,
    phone,
    checkIn,
    checkOut,
    guests,
    message,
    status: "new",
    notes: datesTaken ? "Dates taken, offered alternatives" : null,
    lastContactedAt: null,
  });

  await notifyHostOfInquiry({
    organizationId: property.organizationId,
    propertyName: property.name,
    name,
    email,
    phone,
    checkIn,
    checkOut,
    guests,
    message,
  });

  const { dispatchWebhookEvent } = await import("@/lib/webhooks");
  await dispatchWebhookEvent(property.organizationId, "inquiry.created", {
    propertyId: property.id,
    propertyName: property.name,
    name,
    email,
    phone,
    checkIn,
    checkOut,
    guests,
    message,
  });

  return { success: true, datesTaken, alternatives };
}
