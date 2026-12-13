"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import {
  captureSecurityDeposit,
  createDepositSession,
  createSecurityDepositHoldSession,
  releaseSecurityDeposit,
  stripeConfigured,
} from "@/lib/stripe";
import { sendEmail } from "@/lib/messaging";
import { resolveGuestUrl } from "@/lib/guest-url";
import { provisionDoorCode } from "@/lib/smart-lock";
import { notifyMatchingWaitlist } from "@/lib/ical";

export async function confirmBookingAction(formData: FormData) {
  const { org } = await requireManager();
  const bookingId = String(formData.get("bookingId") ?? "");

  const booking = await db.orm.public.Booking.where({
    id: bookingId,
    organizationId: org.id,
  }).first();
  if (!booking) return;

  const property = await db.orm.public.Property.where({
    id: booking.propertyId,
  }).first();

  let doorCode = booking.doorCode;
  if (!doorCode) {
    const provisioned = await provisionDoorCode({
      provider: property?.smartLockProvider,
      deviceId: property?.smartLockDeviceId,
      guestName: booking.name,
      startsAt: booking.checkIn,
      endsAt: booking.checkOut,
    });
    doorCode = provisioned.code;
  }

  await db.orm.public.Booking.where({ id: booking.id }).update({
    status: "confirmed",
    doorCode,
  });

  revalidatePath("/bookings");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
}

export async function cancelBookingAction(formData: FormData) {
  const { org } = await requireManager();
  const bookingId = String(formData.get("bookingId") ?? "");

  const booking = await db.orm.public.Booking.where({
    id: bookingId,
    organizationId: org.id,
  }).first();
  if (!booking) return;

  await db.orm.public.Booking.where({ id: booking.id }).update({
    status: "cancelled",
  });

  // Notify waitlisted guests if those dates are now free.
  await notifyMatchingWaitlist(booking.propertyId);

  revalidatePath("/bookings");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
}

export async function sendBalanceLinkAction(formData: FormData) {
  const { org } = await requireManager();
  const bookingId = String(formData.get("bookingId") ?? "");

  const booking = await db.orm.public.Booking.where({
    id: bookingId,
    organizationId: org.id,
  }).first();
  if (!booking || booking.balanceAmount <= 0 || booking.balancePaidAt) return;

  const property = await db.orm.public.Property.where({
    id: booking.propertyId,
  }).first();
  if (!property) return;

  let payUrl = await resolveGuestUrl(org, `/book/${property.slug}`);
  if (stripeConfigured()) {
    try {
      const session = await createDepositSession({
        bookingId: booking.id,
        amount: booking.balanceAmount,
        productName: `${property.name} — Remaining Balance`,
        customerEmail: booking.email,
        successUrl: await resolveGuestUrl(org, `/book/${property.slug}?paid=balance`),
        cancelUrl: await resolveGuestUrl(org, `/book/${property.slug}`),
        paymentType: "balance",
      });
      await db.orm.public.Booking.where({ id: booking.id }).update({
        balanceStripeSessionId: session.id,
      });
      payUrl = session.url;
    } catch (err) {
      console.warn("[balance] Stripe session failed:", err);
    }
  }

  await sendEmail({
    to: booking.email,
    subject: `Balance payment link for ${property.name}`,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
      <h2>Remaining balance for ${property.name}</h2>
      <p>Hi ${booking.name}, please submit the remaining balance of <strong>$${(booking.balanceAmount / 100).toFixed(2)}</strong> ahead of check-in.</p>
      <p style="margin:24px 0"><a href="${payUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">Pay $${(booking.balanceAmount / 100).toFixed(2)}</a></p>
    </div>`,
    organizationId: org.id,
    guestId: booking.guestId ?? undefined,
    sourceModule: "booking-balance",
  });

  revalidatePath("/bookings");
}

/**
 * F8: make a Stripe payment link the host can paste into an Airbnb or VRBO
 * chat. The guest pays on the same checkout page as a normal deposit.
 */
export async function createBalancePaymentLinkAction(formData: FormData) {
  const { org } = await requireManager();
  const bookingId = String(formData.get("bookingId") ?? "");

  const booking = await db.orm.public.Booking.where({
    id: bookingId,
    organizationId: org.id,
  }).first();
  if (!booking) redirect("/bookings?error=missing");

  const isBalance = booking.status === "confirmed" && booking.balanceAmount > 0;
  const isDeposit = booking.status === "pending_deposit" && booking.depositAmount > 0;
  if (!isBalance && !isDeposit) redirect("/bookings?error=nothing");
  if (!stripeConfigured()) redirect("/bookings?error=stripe");

  const property = await db.orm.public.Property.where({
    id: booking.propertyId,
  }).first();
  if (!property || property.organizationId !== org.id) {
    redirect("/bookings?error=missing");
  }

  const amount = isBalance ? booking.balanceAmount : booking.depositAmount;
  const label = isBalance ? "remaining balance" : "deposit";

  let payLink = "";
  try {
    const session = await createDepositSession({
      bookingId: booking.id,
      amount,
      productName: `${property.name} — ${isBalance ? "Remaining Balance" : "Deposit"}`,
      customerEmail: booking.email,
      successUrl: await resolveGuestUrl(org, `/book/${property.slug}?paid=${isBalance ? "balance" : "1"}`),
      cancelUrl: await resolveGuestUrl(org, `/book/${property.slug}`),
      paymentType: isBalance ? "balance" : "deposit",
    });

    if (isBalance) {
      await db.orm.public.Booking.where({ id: booking.id }).update({
        balanceStripeSessionId: session.id,
      });
    }

    payLink = session.url;
  } catch (err) {
    console.warn("[payment-link] Stripe session failed:", err);
  }

  if (!payLink) redirect("/bookings?error=link");

  revalidatePath("/bookings");
  redirect(
    `/bookings?payLink=${encodeURIComponent(payLink)}&bookingId=${booking.id}&kind=${encodeURIComponent(label)}`
  );
}

export async function sendSecurityDepositLinkAction(formData: FormData) {
  const { org } = await requireManager();
  const bookingId = String(formData.get("bookingId") ?? "");

  const booking = await db.orm.public.Booking.where({
    id: bookingId,
    organizationId: org.id,
  }).first();
  if (!booking || booking.securityDepositAmount <= 0) return;

  const property = await db.orm.public.Property.where({
    id: booking.propertyId,
  }).first();
  if (!property) return;

  let holdUrl = await resolveGuestUrl(org, `/book/${property.slug}`);
  if (stripeConfigured()) {
    try {
      const session = await createSecurityDepositHoldSession({
        bookingId: booking.id,
        amount: booking.securityDepositAmount,
        productName: `${property.name} — Refundable Security Deposit Hold`,
        customerEmail: booking.email,
        successUrl: await resolveGuestUrl(org, `/book/${property.slug}?hold=1`),
        cancelUrl: await resolveGuestUrl(org, `/book/${property.slug}`),
      });
      holdUrl = session.url;
    } catch (err) {
      console.warn("[security-deposit] Stripe session failed:", err);
    }
  }

  await sendEmail({
    to: booking.email,
    subject: `Refundable security deposit hold for ${property.name}`,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
      <h2>Security deposit hold</h2>
      <p>Hi ${booking.name}, please authorize the refundable <strong>$${(booking.securityDepositAmount / 100).toFixed(2)}</strong> security deposit hold before check-in. It is only a hold and will be released after checkout.</p>
      <p style="margin:24px 0"><a href="${holdUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600">Authorize hold</a></p>
    </div>`,
    organizationId: org.id,
    guestId: booking.guestId ?? undefined,
    sourceModule: "security-deposit",
  });

  revalidatePath("/bookings");
}

export async function releaseSecurityDepositAction(formData: FormData) {
  const { org } = await requireManager();
  const bookingId = String(formData.get("bookingId") ?? "");

  const booking = await db.orm.public.Booking.where({
    id: bookingId,
    organizationId: org.id,
  }).first();
  if (!booking) return;

  if (booking.securityDepositIntentId && stripeConfigured()) {
    try {
      await releaseSecurityDeposit(booking.securityDepositIntentId);
    } catch (err) {
      console.warn("[security-deposit] Release failed:", err);
    }
  }

  await db.orm.public.Booking.where({ id: booking.id }).update({
    securityDepositStatus: "released",
  });

  revalidatePath("/bookings");
}

export async function captureSecurityDepositAction(formData: FormData) {
  const { org } = await requireManager();
  const bookingId = String(formData.get("bookingId") ?? "");

  const booking = await db.orm.public.Booking.where({
    id: bookingId,
    organizationId: org.id,
  }).first();
  if (!booking) return;

  if (booking.securityDepositIntentId && stripeConfigured()) {
    try {
      await captureSecurityDeposit(booking.securityDepositIntentId);
    } catch (err) {
      console.warn("[security-deposit] Capture failed:", err);
    }
  }

  await db.orm.public.Booking.where({ id: booking.id }).update({
    securityDepositStatus: "captured",
  });

  revalidatePath("/bookings");
}
