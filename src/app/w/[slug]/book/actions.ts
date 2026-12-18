"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/prisma/db";
import { stripeConfigured, createDepositSession } from "@/lib/stripe";
import { resolveGuestUrl } from "@/lib/guest-url";
import { calculateStayQuote, type PromoInput } from "@/lib/pricing";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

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

interface ResolvedPromo {
  promo: PromoInput;
  promoRecordId: string | null;
  referredByGuestId: string | null;
}

async function resolvePromo(organizationId: string, rawCode: string): Promise<ResolvedPromo | null> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return null;

  const dbPromo = await db.orm.public.PromoCode.where({
    organizationId,
    code,
    isActive: true,
  }).first();

  if (
    dbPromo &&
    (!dbPromo.expiresAt || dbPromo.expiresAt > new Date()) &&
    (!dbPromo.maxUses || dbPromo.usedCount < dbPromo.maxUses)
  ) {
    return {
      promo: { code: dbPromo.code, type: dbPromo.type, value: dbPromo.value },
      promoRecordId: dbPromo.id,
      referredByGuestId: null,
    };
  }

  const refGuest = await db.orm.public.Guest.where({
    organizationId,
    referralCode: code,
  }).first();
  if (refGuest) {
    return {
      promo: { code, type: "fixed", value: 5000 }, // $50 referral perk
      promoRecordId: null,
      referredByGuestId: refGuest.id,
    };
  }

  return null;
}

/** Check a promo or referral code before the guest submits the form. */
export async function lookupPromoCodeAction(
  slug: string,
  rawCode: string
): Promise<PromoInput | null> {
  const code = rawCode.trim().toUpperCase();
  if (!slug || !code) return null;

  const property = await db.orm.public.Property.where({ slug }).first();
  if (!property || !property.isActive) return null;

  const resolved = await resolvePromo(property.organizationId, code);
  return resolved?.promo ?? null;
}

export async function createBookingAction(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const rawReturnBase = String(formData.get("returnBase") ?? "");
  const returnBase =
    rawReturnBase === `/book/${slug}` ? `/book/${slug}` : `/w/${slug}/book`;
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").toLowerCase().trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const rawGuests = Number(formData.get("guests") ?? 2);
  const checkIn = parseDay(formData.get("checkIn"));
  const checkOut = parseDay(formData.get("checkOut"));
  const promoRaw = String(formData.get("promoCode") ?? "")
    .trim()
    .toUpperCase();
  const agreementSignedName = String(
    formData.get("agreementSignedName") ?? ""
  ).trim();
  const agreed = formData.get("agreed") === "on";

  const back = (code: string) =>
    `${returnBase}?error=${encodeURIComponent(code)}`;

  if (!name || !EMAIL_RE.test(email)) redirect(back("contact"));
  if (!checkIn || !checkOut) redirect(back("dates"));
  if (checkIn < startOfTodayUtc()) redirect(back("past"));
  if (checkOut <= checkIn) redirect(back("range"));
  if (!Number.isFinite(rawGuests) || rawGuests < 1 || rawGuests > 12) {
    redirect(back("guests"));
  }

  const property = await db.orm.public.Property.where({ slug }).first();
  if (!property || !property.isActive) redirect(back("unavailable"));

  if (property.rentalAgreementText && (!agreed || !agreementSignedName)) {
    redirect(back("agreement"));
  }

  const [wifiPage, seasonalRates] = await Promise.all([
    db.orm.public.WifiPage.where({ propertyId: property.id }).first(),
    db.orm.public.SeasonalRate.where({ propertyId: property.id }).all(),
  ]);

  const directEnabled =
    property.directBookingEnabled || Boolean(wifiPage?.directBookingEnabled);
  if (!directEnabled) {
    redirect(back("closed"));
  }
  if (!property.nightlyRate || property.nightlyRate <= 0) {
    redirect(back("no_rate"));
  }

  // Check promo code or guest referral code
  const resolvedPromo = promoRaw
    ? await resolvePromo(property.organizationId, promoRaw)
    : null;
  const promo = resolvedPromo?.promo ?? null;
  const promoRecordId = resolvedPromo?.promoRecordId ?? null;
  const referredByGuestId = resolvedPromo?.referredByGuestId ?? null;

  const quote = calculateStayQuote({
    checkIn,
    checkOut,
    baseNightlyRate: property.nightlyRate,
    weekendNightlyRate: property.weekendNightlyRate,
    cleaningFee: property.cleaningFee,
    taxRatePercent: property.taxRatePercent,
    minNights: property.minNights,
    depositPercent: property.depositPercent || wifiPage?.depositPercent || 20,
    seasonalRates,
    promo,
  });

  if (quote.nights < quote.effectiveMinNights) {
    redirect(back("min_nights"));
  }

  // No double booking: check stays + bookings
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
  if (stayClash || bookingClash) {
    redirect(
      `${returnBase}?error=taken&checkIn=${encodeURIComponent(String(formData.get("checkIn") ?? ""))}&checkOut=${encodeURIComponent(String(formData.get("checkOut") ?? ""))}`
    );
  }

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
      referredByGuestId,
    }));

  const headerStore = await headers();
  const ip =
    headerStore.get("x-forwarded-for")?.split(",")[0].trim() ??
    headerStore.get("x-real-ip") ??
    null;

  const balanceDueAt = new Date(checkIn);
  balanceDueAt.setDate(balanceDueAt.getDate() - 7);

  const booking = await db.orm.public.Booking.create({
    organizationId: property.organizationId,
    propertyId: property.id,
    guestId: guest.id,
    name,
    email,
    phone,
    checkIn,
    checkOut,
    guests: Math.round(rawGuests),
    totalAmount: quote.totalAmount,
    depositAmount: quote.depositAmount,
    balanceAmount: quote.balanceAmount,
    balanceDueAt,
    promoCode: quote.appliedPromoCode,
    discountAmount: quote.discountAmount,
    agreementSignedAt: agreementSignedName ? new Date() : null,
    agreementSignedName: agreementSignedName || null,
    agreementSignedIp: agreementSignedName ? ip : null,
    securityDepositAmount: property.securityDepositAmount,
    status: "pending_deposit",
    stripeSessionId: null,
  });

  if (promoRecordId) {
    const current = await db.orm.public.PromoCode.where({ id: promoRecordId }).first();
    if (current) {
      await db.orm.public.PromoCode.where({ id: promoRecordId }).update({
        usedCount: current.usedCount + 1,
      });
    }
  }

  const org = await db.orm.public.Organization.where({
    id: property.organizationId,
  }).first();
  const base = await resolveGuestUrl(org ?? { customDomain: null }, returnBase);

  let checkoutUrl: string | null = null;
  if (stripeConfigured()) {
    try {
      const session = await createDepositSession({
        bookingId: booking.id,
        amount: quote.depositAmount,
        productName: `Deposit — ${property.name}, ${quote.nights} night${quote.nights === 1 ? "" : "s"}`,
        customerEmail: email,
        successUrl: `${base}?paid=1`,
        cancelUrl: `${base}?error=cancelled`,
      });
      await db.orm.public.Booking.where({ id: booking.id }).update({
        stripeSessionId: session.id,
      });
      checkoutUrl = session.url;
    } catch {
      checkoutUrl = null;
    }
  }

  revalidatePath("/calendar");
  revalidatePath("/bookings");
  revalidatePath(`/book/${property.slug}`);
  redirect(checkoutUrl ?? `${base}?manual=1`);
}

export async function joinWaitlistAction(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const rawReturnBase = String(formData.get("returnBase") ?? "");
  const returnBase =
    rawReturnBase === `/book/${slug}` ? `/book/${slug}` : `/w/${slug}/book`;
  const name = String(formData.get("name") ?? "").trim() || null;
  const email = String(formData.get("email") ?? "").toLowerCase().trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const checkIn = parseDay(formData.get("checkIn"));
  const checkOut = parseDay(formData.get("checkOut"));

  if (!EMAIL_RE.test(email) || !checkIn || !checkOut || checkOut <= checkIn) {
    redirect(`${returnBase}?error=dates`);
  }

  const property = await db.orm.public.Property.where({ slug }).first();
  if (!property) redirect(returnBase);

  await db.orm.public.WaitlistEntry.create({
    organizationId: property.organizationId,
    propertyId: property.id,
    email,
    name,
    phone,
    checkIn,
    checkOut,
    status: "waiting",
  });

  redirect(`${returnBase}?waitlisted=1`);
}
