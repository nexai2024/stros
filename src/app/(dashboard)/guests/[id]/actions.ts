"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import { sendSms } from "@/lib/sms";
import { resolveGuestUrl } from "@/lib/guest-url";
import { emailFooter, emailHeader } from "@/lib/email-brand";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * The property behind a guest: newest stay first, then newest booking.
 * Used by the review ask and the repeat discount.
 */
async function latestPropertyForGuest(guestId: string) {
  const stay = await db.orm.public.Stay.where({ guestId })
    .orderBy((s) => s.checkIn.desc())
    .first();

  if (stay) {
    const property = await db.orm.public.Property.where({
      id: stay.propertyId,
    }).first();
    if (property) return property;
  }

  const booking = await db.orm.public.Booking.where({ guestId })
    .orderBy((b) => b.createdAt.desc())
    .first();

  if (booking) {
    return db.orm.public.Property.where({ id: booking.propertyId }).first();
  }

  return null;
}

/** F3: one tap review ask to the last property the guest stayed at. */
export async function askForReviewAction(formData: FormData) {
  const { org } = await requireManager();
  const guestId = String(formData.get("guestId") ?? "");

  const guest = await db.orm.public.Guest.where({
    id: guestId,
    organizationId: org.id,
  }).first();
  if (!guest) redirect("/guests?tool=none");

  const property = await latestPropertyForGuest(guest.id);
  if (!property) redirect(`/guests/${guest.id}?tool=noproperty`);

  const reviewLink = await resolveGuestUrl(org, `/w/${property.slug}/review`);
  const firstName = guest.firstName ?? "there";
  const smsBody = `Hi ${firstName}, thanks for staying at ${property.name}! If you have a minute, would you leave us a review? ${reviewLink}`;

  let sent = false;
  if (guest.phone) {
    await sendSms({
      to: guest.phone,
      body: smsBody,
      organizationId: org.id,
      guestId: guest.id,
      sourceModule: "review-ask",
    });
    // The message log records the delivery status either way.
    sent = true;
  } else if (guest.email) {
    await sendEmail({
      to: guest.email,
      subject: `How was your stay at ${property.name}?`,
      html: `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#0f172a">
        ${emailHeader(await resolveGuestUrl(org, "/"))}
        <p>Hi ${escapeHtml(firstName)},</p>
        <p>Thanks for staying at <strong>${escapeHtml(property.name)}</strong>. If you have a minute, a short review helps us a lot.</p>
        <p style="margin:24px 0">
          <a href="${reviewLink}" style="display:inline-block;background:#1B2A4A;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">Leave a review</a>
        </p>
        ${emailFooter(await resolveGuestUrl(org, "/"))}
      </div>`,
      organizationId: org.id,
      guestId: guest.id,
      sourceModule: "review-ask",
    });
    sent = true;
  }

  revalidatePath(`/guests/${guest.id}`);
  redirect(`/guests/${guest.id}?tool=${sent ? "review" : "none"}`);
}

/** F4: create a repeat-guest code and send it by SMS (or email). */
export async function sendRepeatDiscountAction(formData: FormData) {
  const { org } = await requireManager();
  const guestId = String(formData.get("guestId") ?? "");
  const rawPercent = Number(formData.get("percent") ?? 10);
  const percent = Number.isFinite(rawPercent)
    ? Math.min(50, Math.max(1, Math.round(rawPercent)))
    : 10;

  const guest = await db.orm.public.Guest.where({
    id: guestId,
    organizationId: org.id,
  }).first();
  if (!guest) redirect("/guests?tool=none");

  const property = await latestPropertyForGuest(guest.id);
  if (!property) redirect(`/guests/${guest.id}?tool=noproperty`);

  // Unique short code, e.g. RETURN7K2M.
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let attempt = 0; attempt < 8 && !code; attempt++) {
    let suffix = "";
    for (let i = 0; i < 4; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    const candidate = `RETURN${suffix}`;
    const taken = await db.orm.public.PromoCode.where({ code: candidate }).first();
    if (!taken) code = candidate;
  }
  if (!code) redirect(`/guests/${guest.id}?tool=nocode`);

  await db.orm.public.PromoCode.create({
    organizationId: org.id,
    code,
    type: "percent",
    value: percent,
    maxUses: null,
    usedCount: 0,
    expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    isActive: true,
  });

  const bookLink = await resolveGuestUrl(org, `/w/${property.slug}/book`);
  const firstName = guest.firstName ?? "there";
  // The booking form has a promo field, not a link parameter, so the guest
  // must type the code. The message says so.
  const smsBody = `Hi ${firstName}, ${percent}% off your next stay at ${property.name}. Book here: ${bookLink} and type code ${code} in the promo box. Code ends in 60 days.`;

  let channel = "sms";
  if (guest.phone) {
    await sendSms({
      to: guest.phone,
      body: smsBody,
      organizationId: org.id,
      guestId: guest.id,
      sourceModule: "repeat-discount",
    });
  } else if (guest.email) {
    channel = "email";
    await sendEmail({
      to: guest.email,
      subject: `${percent}% off your next stay at ${property.name}`,
      html: `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#0f172a">
        ${emailHeader(await resolveGuestUrl(org, "/"))}
        <p>Hi ${escapeHtml(firstName)},</p>
        <p>Come back to <strong>${escapeHtml(property.name)}</strong> for <strong>${percent}% less</strong>. Type the code below in the promo box when you book.</p>
        <p style="font-size:24px;font-weight:700;letter-spacing:2px;font-family:monospace;background:#F7F5F2;padding:12px 16px;border-radius:8px;display:inline-block">${code}</p>
        <p style="margin:24px 0">
          <a href="${bookLink}" style="display:inline-block;background:#1B2A4A;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">Book your next stay</a>
        </p>
        <p style="color:#64748b;font-size:13px">The code works for 60 days.</p>
        ${emailFooter(await resolveGuestUrl(org, "/"))}
      </div>`,
      organizationId: org.id,
      guestId: guest.id,
      sourceModule: "repeat-discount",
    });
  } else {
    redirect(`/guests/${guest.id}?tool=nocontact`);
  }

  revalidatePath(`/guests/${guest.id}`);
  revalidatePath("/promos");
  redirect(`/guests/${guest.id}?tool=discount&code=${code}&channel=${channel}`);
}

export async function updateGuestCrmAction(formData: FormData) {
  const { org } = await requireManager();
  const guestId = String(formData.get("guestId") ?? "");
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const tagsRaw = String(formData.get("tags") ?? "");
  const tags = [
    ...new Set(
      tagsRaw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    ),
  ];

  const guest = await db.orm.public.Guest.where({
    id: guestId,
    organizationId: org.id,
  }).first();
  if (!guest) return;

  await db.orm.public.Guest.where({ id: guest.id }).update({ notes, tags });
  revalidatePath(`/guests/${guest.id}`);
  revalidatePath("/guests");
}

export async function generateGuestReferralCodeAction(formData: FormData) {
  const { org } = await requireManager();
  const guestId = String(formData.get("guestId") ?? "");

  const guest = await db.orm.public.Guest.where({
    id: guestId,
    organizationId: org.id,
  }).first();
  if (!guest || guest.referralCode) return;

  const prefix = (guest.firstName ?? "GUEST")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 6);
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const code = `${prefix || "REF"}${rand}`;

  await db.orm.public.Guest.where({ id: guest.id }).update({
    referralCode: code,
  });

  revalidatePath(`/guests/${guest.id}`);
}

export async function sendDirectGuestMessageAction(formData: FormData) {
  const { org } = await requireManager();
  const guestId = String(formData.get("guestId") ?? "");
  const channel = String(formData.get("channel") ?? "email");
  const subject = String(formData.get("subject") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();

  if (!body) return;

  const guest = await db.orm.public.Guest.where({
    id: guestId,
    organizationId: org.id,
  }).first();
  if (!guest) return;

  if (channel === "sms" && guest.phone) {
    await sendSms({
      to: guest.phone,
      body,
      organizationId: org.id,
      guestId: guest.id,
      sourceModule: "guest-inbox",
    });
  } else if (guest.email) {
    await sendEmail({
      to: guest.email,
      subject: subject || `Message from ${org.name}`,
      html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0f172a"><p style="white-space:pre-wrap">${body.replace(/</g, "&lt;")}</p></div>`,
      organizationId: org.id,
      guestId: guest.id,
      sourceModule: "guest-inbox",
    });
  }

  revalidatePath(`/guests/${guest.id}`);
}
