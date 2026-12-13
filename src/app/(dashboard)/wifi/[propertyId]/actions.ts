"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import { guestUrl } from "@/lib/guest-url";

function text(formData: FormData, key: string): string | null {
  const value = String(formData.get(key) ?? "").trim();
  return value || null;
}

function clampInt(
  value: FormDataEntryValue | null,
  fallback: number,
  min: number,
  max: number
): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function safeUrl(value: string | null): string | null {
  if (!value) return null;
  return /^https?:\/\//i.test(value) ? value : null;
}

export async function updateWifiPageAction(formData: FormData) {
  const { org } = await requireManager();
  const wifiPageId = String(formData.get("wifiPageId") ?? "");

  const wifiPage = await db.orm.public.WifiPage.where({ id: wifiPageId }).first();
  if (!wifiPage) return;

  // Verify this page belongs to the org
  const property = await db.orm.public.Property.where({
    id: wifiPage.propertyId,
    organizationId: org.id,
  }).first();
  if (!property) return;

  await db.orm.public.WifiPage.where({ id: wifiPageId }).update({
    headlineText: String(formData.get("headlineText") ?? "").trim() ||
      wifiPage.headlineText,
    bodyText: String(formData.get("bodyText") ?? "").trim(),
    ctaText: String(formData.get("ctaText") ?? "").trim() || wifiPage.ctaText,
    brandColor: String(formData.get("brandColor") ?? "") || wifiPage.brandColor,
    rebookingMode: formData.get("rebookingMode") === "direct_link"
      ? "direct_link"
      : "inquiry_form",
    rebookingUrl: safeUrl(text(formData, "rebookingUrl")),
    rebookingLabel:
      text(formData, "rebookingLabel") || "Book Again & Save 10%",
    localTips: text(formData, "localTips"),
    checkInInfo: text(formData, "checkInInfo"),
    houseRules: text(formData, "houseRules"),
    tvInfo: text(formData, "tvInfo"),
    checkOutInfo: text(formData, "checkOutInfo"),
    reviewUrl: safeUrl(text(formData, "reviewUrl")),
    discountPercent: clampInt(formData.get("discountPercent"), 10, 0, 50),
    depositPercent: clampInt(formData.get("depositPercent"), 20, 5, 100),
    directBookingEnabled: formData.get("directBookingEnabled") === "on",
    reviewRequestEnabled: formData.get("reviewRequestEnabled") === "on",
    seqThankYouDays: clampInt(formData.get("seqThankYouDays"), 1, 0, 30),
    seqRebook1Days: clampInt(formData.get("seqRebook1Days"), 180, 30, 365),
    seqRebook2Days: clampInt(formData.get("seqRebook2Days"), 305, 120, 730),
    seqReviewDays: clampInt(formData.get("seqReviewDays"), 3, 0, 60),
    seqThankYouSubject: formData.has("seqThankYouSubject")
      ? text(formData, "seqThankYouSubject")
      : wifiPage.seqThankYouSubject,
    seqThankYouBody: formData.has("seqThankYouBody")
      ? text(formData, "seqThankYouBody")
      : wifiPage.seqThankYouBody,
    seqReviewSubject: formData.has("seqReviewSubject")
      ? text(formData, "seqReviewSubject")
      : wifiPage.seqReviewSubject,
    seqReviewBody: formData.has("seqReviewBody")
      ? text(formData, "seqReviewBody")
      : wifiPage.seqReviewBody,
    seqRebook1Subject: formData.has("seqRebook1Subject")
      ? text(formData, "seqRebook1Subject")
      : wifiPage.seqRebook1Subject,
    seqRebook1Body: formData.has("seqRebook1Body")
      ? text(formData, "seqRebook1Body")
      : wifiPage.seqRebook1Body,
    seqRebook2Subject: formData.has("seqRebook2Subject")
      ? text(formData, "seqRebook2Subject")
      : wifiPage.seqRebook2Subject,
    seqRebook2Body: formData.has("seqRebook2Body")
      ? text(formData, "seqRebook2Body")
      : wifiPage.seqRebook2Body,
    preArrivalEnabled: formData.has("preArrivalEnabled")
      ? formData.get("preArrivalEnabled") === "on"
      : wifiPage.preArrivalEnabled,
    midStayPulseEnabled: formData.has("midStayPulseEnabled")
      ? formData.get("midStayPulseEnabled") === "on"
      : wifiPage.midStayPulseEnabled,
    cardTemplate: formData.has("cardTemplate")
      ? String(formData.get("cardTemplate") ?? "modern")
      : wifiPage.cardTemplate,
    guideItemsJson: formData.has("guideItemsJson")
      ? text(formData, "guideItemsJson")
      : wifiPage.guideItemsJson,
  });

  revalidatePath(`/wifi/${property.id}`);
  revalidatePath(`/w/${property.slug}`);
  revalidatePath(`/w/${property.slug}/guide`);
}

export async function toggleSetupStepAction(formData: FormData) {
  const { org } = await requireManager();
  const propertyId = String(formData.get("propertyId") ?? "");
  const step = String(formData.get("step") ?? "");
  const done = formData.get("done") === "true";

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) return;

  if (step === "qr_printed") {
    await db.orm.public.Property.where({ id: propertyId }).update({
      setupQrPrintedAt: done ? new Date() : null,
    });
  }

  if (step === "password_removed") {
    await db.orm.public.Property.where({ id: propertyId }).update({
      setupPasswordRemovedAt: done ? new Date() : null,
    });
  }

  revalidatePath(`/wifi/${propertyId}`);
  revalidatePath("/dashboard");
  revalidatePath("/wifi");
}

export async function togglePropertyActiveAction(formData: FormData) {
  const { org } = await requireManager();
  const propertyId = String(formData.get("propertyId") ?? "");
  const active = formData.get("active") === "true";

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) return;

  await db.orm.public.Property.where({ id: property.id }).update({
    isActive: active,
  });

  revalidatePath(`/wifi/${propertyId}`);
  revalidatePath("/wifi");
}

export async function sendTestEmailAction(formData: FormData) {
  const { org } = await requireManager();
  const propertyId = String(formData.get("propertyId") ?? "");

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) redirect(`/wifi/${propertyId}?test=failed`);

  const member = await db.orm.public.Member.where({
    organizationId: org.id,
  }).first();
  const user = member
    ? await db.orm.public.User.where({ id: member.userId }).first()
    : null;
  const memberEmail = user?.email ?? null;

  if (!memberEmail) redirect(`/wifi/${propertyId}?test=failed`);

  const wifiPage = await db.orm.public.WifiPage.where({
    propertyId: property.id,
  }).first();
  const guideUrl = guestUrl(org, `/w/${property.slug}/guide`);
  const captureUrl = guestUrl(org, `/w/${property.slug}`);

  const result = await sendEmail({
    to: memberEmail,
    subject: `Test email for ${property.name}`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#111">
        <h2 style="color:${wifiPage?.brandColor ?? "#2563eb"}">This is what guests see</h2>
        <p>Your guest page for <strong>${property.name}</strong> sends this thank-you email after checkout.</p>
        <p><a href="${captureUrl}">${captureUrl}</a></p>
        <p><a href="${guideUrl}">Open the local guide</a></p>
        <p style="color:#888;font-size:12px">Sent from your Roomkey dashboard. No guest was contacted.</p>
      </div>`,
    organizationId: org.id,
    sourceModule: "wifi-capture",
  });

  redirect(`/wifi/${propertyId}?test=${result.success ? "sent" : "failed"}`);
}
