"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { calculateStayQuote } from "@/lib/pricing";
import { createDepositSession, stripeConfigured } from "@/lib/stripe";
import { sendEmail } from "@/lib/messaging";
import { resolveGuestUrl } from "@/lib/guest-url";

const ALLOWED = ["new", "contacted", "booked", "declined"];

export async function updateInquiryStatusAction(formData: FormData) {
  const { org } = await requireManager();
  const inquiryId = String(formData.get("inquiryId") ?? "");
  const status = String(formData.get("status") ?? "");

  if (!ALLOWED.includes(status)) return;

  const inquiry = await db.orm.public.RepeatInquiry.where({
    id: inquiryId,
    organizationId: org.id,
  }).first();
  if (!inquiry) return;

  const notesField = formData.get("notes");
  const notes =
    notesField === null ? inquiry.notes : String(notesField).trim() || null;

  await db.orm.public.RepeatInquiry.where({ id: inquiry.id }).update({
    status,
    notes,
  });

  revalidatePath("/inquiries");
  revalidatePath("/dashboard");
}

export async function markInquiryBookedAction(formData: FormData) {
  const { org } = await requireManager();
  const inquiryId = String(formData.get("inquiryId") ?? "");

  const inquiry = await db.orm.public.RepeatInquiry.where({
    id: inquiryId,
    organizationId: org.id,
  }).first();
  if (!inquiry) return;

  await db.orm.public.RepeatInquiry.where({ id: inquiry.id }).update({
    status: "booked",
  });

  revalidatePath("/inquiries");
  revalidatePath("/dashboard");
}

export async function markInquiryContactedAction(formData: FormData) {
  const { org } = await requireManager();
  const inquiryId = String(formData.get("inquiryId") ?? "");

  const inquiry = await db.orm.public.RepeatInquiry.where({
    id: inquiryId,
    organizationId: org.id,
  }).first();
  if (!inquiry) return;

  await db.orm.public.RepeatInquiry.where({ id: inquiry.id }).update({
    status: inquiry.status === "booked" ? "booked" : "contacted",
    lastContactedAt: new Date(),
  });

  revalidatePath("/inquiries");
  revalidatePath("/dashboard");
}

/**
 * One-click Quick Quote: calculates stay total using the property's dynamic
 * pricing + repeat discount, creates a pending Booking, generates a Stripe
 * deposit Checkout URL (when configured), and emails the quote to the guest.
 */
export async function sendQuickQuoteAction(formData: FormData) {
  const { org } = await requireManager();
  const inquiryId = String(formData.get("inquiryId") ?? "");

  const inquiry = await db.orm.public.RepeatInquiry.where({
    id: inquiryId,
    organizationId: org.id,
  }).first();
  if (!inquiry || !inquiry.checkIn || !inquiry.checkOut) return;

  const [property, wifiPage, seasonalRates] = await Promise.all([
    db.orm.public.Property.where({ id: inquiry.propertyId }).first(),
    db.orm.public.WifiPage.where({ propertyId: inquiry.propertyId }).first(),
    db.orm.public.SeasonalRate.where({ propertyId: inquiry.propertyId }).all(),
  ]);
  if (!property) return;

  const baseRate = property.nightlyRate ?? 20000;
  const discountPct = wifiPage?.discountPercent ?? 10;
  const depositPct = wifiPage?.depositPercent ?? 20;

  const quote = calculateStayQuote({
    checkIn: new Date(inquiry.checkIn),
    checkOut: new Date(inquiry.checkOut),
    baseNightlyRate: baseRate,
    weekendNightlyRate: property.weekendNightlyRate,
    cleaningFee: property.cleaningFee,
    taxRatePercent: property.taxRatePercent,
    minNights: property.minNights,
    depositPercent: depositPct,
    seasonalRates,
    promo:
      discountPct > 0
        ? { code: "REPEATGUEST", type: "percent", value: discountPct }
        : null,
  });

  const balanceDueAt = new Date(inquiry.checkIn);
  balanceDueAt.setDate(balanceDueAt.getDate() - 7);

  const booking = await db.orm.public.Booking.create({
    organizationId: org.id,
    propertyId: property.id,
    guestId: inquiry.guestId,
    name: inquiry.name,
    email: inquiry.email,
    phone: inquiry.phone,
    checkIn: inquiry.checkIn,
    checkOut: inquiry.checkOut,
    guests: inquiry.guests,
    totalAmount: quote.totalAmount,
    depositAmount: quote.depositAmount,
    balanceAmount: quote.balanceAmount,
    balanceDueAt,
    promoCode: quote.appliedPromoCode,
    discountAmount: quote.discountAmount,
    securityDepositAmount: property.securityDepositAmount,
    status: "pending_deposit",
  });

  let payUrl = await resolveGuestUrl(org, `/book/${property.slug}`);
  if (stripeConfigured()) {
    try {
      const session = await createDepositSession({
        bookingId: booking.id,
        amount: quote.depositAmount,
        productName: `${property.name} (${quote.nights} nights — ${depositPct}% deposit)`,
        customerEmail: inquiry.email,
        successUrl: await resolveGuestUrl(org, `/book/${property.slug}?paid=1`),
        cancelUrl: await resolveGuestUrl(org, `/book/${property.slug}`),
      });
      await db.orm.public.Booking.where({ id: booking.id }).update({
        stripeSessionId: session.id,
      });
      payUrl = session.url;
    } catch (err) {
      console.warn("[quick-quote] Stripe session failed:", err);
    }
  }

  await sendEmail({
    to: inquiry.email,
    subject: `Your direct stay quote for ${property.name} (${quote.nights} nights)`,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
      <h2>Your quote for ${property.name}</h2>
      <p>Hi ${inquiry.name}, we would love to welcome you back for <strong>${new Date(inquiry.checkIn).toLocaleDateString()} – ${new Date(inquiry.checkOut).toLocaleDateString()}</strong> (${quote.nights} nights).</p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin:16px 0;font-size:14px">
        <p style="margin:0 0 6px">Stay subtotal: <strong>$${(quote.accommodationSubtotal / 100).toFixed(2)}</strong></p>
        ${quote.discountAmount > 0 ? `<p style="margin:0 0 6px;color:#059669">Repeat guest discount (${discountPct}%): <strong>-$${(quote.discountAmount / 100).toFixed(2)}</strong></p>` : ""}
        ${quote.cleaningFee > 0 ? `<p style="margin:0 0 6px">Cleaning fee: <strong>$${(quote.cleaningFee / 100).toFixed(2)}</strong></p>` : ""}
        ${quote.taxAmount > 0 ? `<p style="margin:0 0 6px">Taxes: <strong>$${(quote.taxAmount / 100).toFixed(2)}</strong></p>` : ""}
        <p style="margin:10px 0 0;padding-top:10px;border-top:1px solid #e2e8f0;font-size:16px">Total: <strong>$${(quote.totalAmount / 100).toFixed(2)}</strong> · Deposit due now: <strong>$${(quote.depositAmount / 100).toFixed(2)}</strong></p>
      </div>
      <p style="margin:24px 0">
        <a href="${payUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">Lock in dates — Pay $${(quote.depositAmount / 100).toFixed(0)} deposit</a>
      </p>
    </div>`,
    organizationId: org.id,
    guestId: inquiry.guestId ?? undefined,
    sourceModule: "quick-quote",
  });

  await db.orm.public.RepeatInquiry.where({ id: inquiry.id }).update({
    status: "contacted",
    lastContactedAt: new Date(),
    notes: `${inquiry.notes ? `${inquiry.notes}\n` : ""}Sent $${(quote.totalAmount / 100).toFixed(0)} quote ($${(quote.depositAmount / 100).toFixed(0)} deposit).`,
  });

  revalidatePath("/inquiries");
  revalidatePath("/bookings");
}
