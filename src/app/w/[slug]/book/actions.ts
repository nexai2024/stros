"use server";

import { redirect } from "next/navigation";
import { db } from "@/prisma/db";
import { stripeConfigured, createDepositSession } from "@/lib/stripe";
import { guestUrl } from "@/lib/guest-url";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const DAY = 24 * 60 * 60 * 1000;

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

export async function createBookingAction(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").toLowerCase().trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const rawGuests = Number(formData.get("guests") ?? 2);
  const checkIn = parseDay(formData.get("checkIn"));
  const checkOut = parseDay(formData.get("checkOut"));

  const back = (code: string) =>
    `/w/${slug}/book?error=${encodeURIComponent(code)}`;

  if (!name || !EMAIL_RE.test(email)) redirect(back("contact"));
  if (!checkIn || !checkOut) redirect(back("dates"));
  if (checkIn < startOfTodayUtc()) redirect(back("past"));
  if (checkOut <= checkIn) redirect(back("range"));
  if (!Number.isFinite(rawGuests) || rawGuests < 1 || rawGuests > 12) {
    redirect(back("guests"));
  }

  const property = await db.orm.public.Property.where({ slug }).first();
  if (!property || !property.isActive) redirect(back("unavailable"));

  const wifiPage = await db.orm.public.WifiPage.where({
    propertyId: property.id,
  }).first();
  if (!wifiPage?.directBookingEnabled || !property.nightlyRate) {
    redirect(back("closed"));
  }

  // No double booking: a stay or a live booking must not overlap.
  const [stayClash, bookingClashes] = await Promise.all([
    db.orm.public.Stay.where({ propertyId: property.id, status: "confirmed" })
      .where((s) => s.checkIn.lt(checkOut))
      .where((s) => s.checkOut.gt(checkIn))
      .first(),
    db.orm.public.Booking.where({ propertyId: property.id })
      .where((b) => b.checkIn.lt(checkOut))
      .where((b) => b.checkOut.gt(checkIn))
      .all(),
  ]);

  const bookingClash = bookingClashes.some((b) => b.status !== "cancelled");
  if (stayClash || bookingClash) redirect(back("taken"));

  const nights = Math.round((checkOut.getTime() - checkIn.getTime()) / DAY);
  const total = nights * property.nightlyRate;
  const depositPercent = Math.min(100, Math.max(1, wifiPage.depositPercent));
  const deposit = Math.max(100, Math.round((total * depositPercent) / 100));
  const guests = Math.round(rawGuests);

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
      source: "direct",
      otaMasked: false,
    }));

  const booking = await db.orm.public.Booking.create({
    organizationId: property.organizationId,
    propertyId: property.id,
    guestId: guest.id,
    name,
    email,
    phone,
    checkIn,
    checkOut,
    guests,
    totalAmount: total,
    depositAmount: deposit,
    status: "pending_deposit",
    stripeSessionId: null,
  });

  const org = await db.orm.public.Organization.where({
    id: property.organizationId,
  }).first();
  const base = guestUrl(
    org ?? { customDomain: null },
    `/w/${property.slug}/book`
  );

  let checkoutUrl: string | null = null;

  if (stripeConfigured()) {
    try {
      const session = await createDepositSession({
        bookingId: booking.id,
        amount: deposit,
        productName: `Deposit — ${property.name}, ${nights} night${nights === 1 ? "" : "s"}`,
        customerEmail: email,
        successUrl: `${base}?paid=1`,
        cancelUrl: `${base}?error=cancelled`,
      });

      await db.orm.public.Booking.where({ id: booking.id }).update({
        stripeSessionId: session.id,
      });

      checkoutUrl = session.url;
    } catch {
      // The booking is saved; the host can still send a payment link.
      checkoutUrl = null;
    }
  }

  redirect(checkoutUrl ?? `${base}?manual=1`);
}
