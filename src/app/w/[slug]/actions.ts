"use server";

import { db } from "@/prisma/db";
import { scheduleWifiSequence } from "@/modules/wifi-capture/sequences";
import { headers } from "next/headers";

export interface CaptureResult {
  success: boolean;
  error?: string;
  wifiPassword?: string;
  wifiSsid?: string;
  rebookingMode?: string;
  rebookingUrl?: string | null;
  rebookingLabel?: string;
  wantsInquiry?: boolean;
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const CONSENT_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function captureGuestAction(
  formData: FormData
): Promise<CaptureResult> {
  // Honeypot: real guests never fill this hidden field. Bots get a quiet fail.
  if (String(formData.get("website") ?? "").trim()) {
    return { success: false };
  }

  const propertyId = String(formData.get("propertyId") ?? "");
  const wifiPageId = String(formData.get("wifiPageId") ?? "");
  const email = String(formData.get("email") ?? "").toLowerCase().trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const firstName = String(formData.get("firstName") ?? "").trim() || null;

  if (!EMAIL_RE.test(email)) {
    return { success: false, error: "Enter a valid email address." };
  }

  if (phone && phone.replace(/\D/g, "").length < 7) {
    return {
      success: false,
      error: "Enter a valid phone number, or leave the field empty.",
    };
  }

  const property = await db.orm.public.Property.where({ id: propertyId }).first();
  if (!property || !property.isActive) {
    return {
      success: false,
      error: "This page is not available. Ask the host for the Wi-Fi password.",
    };
  }

  const wifiPage = await db.orm.public.WifiPage.where({ id: wifiPageId }).first();
  if (!wifiPage || wifiPage.propertyId !== property.id) {
    return { success: false, error: "This page is not available." };
  }

  const headerStore = await headers();
  const ip =
    headerStore.get("x-forwarded-for")?.split(",")[0].trim() ??
    headerStore.get("x-real-ip") ??
    null;
  const userAgent = headerStore.get("user-agent") ?? null;

  // Upsert guest
  const existing = await db.orm.public.Guest.where({
    organizationId: property.organizationId,
    email,
  }).first();

  let guest;
  if (existing) {
    guest = existing;
    // Update if we now have more data
    if (phone || firstName) {
      await db.orm.public.Guest.where({ id: existing.id }).update({
        phone: phone ?? existing.phone,
        firstName: firstName ?? existing.firstName,
      });
    }
  } else {
    guest = await db.orm.public.Guest.create({
      organizationId: property.organizationId,
      email,
      phone,
      firstName,
      lastName: null,
      source: "wifi",
      otaMasked: email.includes("@reply.airbnb.com"),
    });
  }

  // Log consent once per 24h. Repeated scans must not inflate the audit trail.
  const since = new Date(Date.now() - CONSENT_WINDOW_MS);
  const recentConsent = await db.orm.public.ConsentLog.where({
    guestId: guest.id,
  })
    .where((c) => c.createdAt.gt(since))
    .first();

  if (!recentConsent) {
    await db.orm.public.ConsentLog.create({
      guestId: guest.id,
      channel: "email",
      source: "wifi-capture",
      ipAddress: ip,
      userAgent,
      consentText: wifiPage.consentText,
    });

    if (phone) {
      await db.orm.public.ConsentLog.create({
        guestId: guest.id,
        channel: "sms",
        source: "wifi-capture",
        ipAddress: ip,
        userAgent,
        consentText: wifiPage.consentText,
      });
    }
  }

  // Mark the newest unconverted scan as converted. No new scan is created here.
  const latestScan = await db.orm.public.WifiScan.where({
    propertyId,
    converted: false,
  })
    .orderBy((s) => s.createdAt.desc())
    .first();

  if (latestScan) {
    await db.orm.public.WifiScan.where({ id: latestScan.id }).update({
      guestId: guest.id,
      converted: true,
    });
  }

  // Find the current stay (if any) based on today's date
  const today = new Date();
  const currentStay = await db.orm.public.Stay.where({
    propertyId,
    status: "confirmed",
  })
    .where((s) => s.checkIn.lte(today))
    .where((s) => s.checkOut.gte(today))
    .first();

  if (currentStay && !currentStay.guestId) {
    await db.orm.public.Stay.where({ id: currentStay.id }).update({
      guestId: guest.id,
    });
  }

  // Schedule rebooking sequences
  await scheduleWifiSequence({
    guestId: guest.id,
    wifiPageId,
    stayId: currentStay?.id,
    checkoutDate: currentStay?.checkOut ?? undefined,
  });

  // Keep the host's CTA wording, but always show the current discount.
  const rebookingLabel = /\d+\s*%/.test(wifiPage.rebookingLabel)
    ? wifiPage.rebookingLabel.replace(/\d+\s*%/, `${wifiPage.discountPercent}%`)
    : wifiPage.rebookingLabel;

  return {
    success: true,
    wifiPassword: property.wifiPassword ?? "",
    wifiSsid: property.wifiSsid ?? "",
    rebookingMode: wifiPage.rebookingMode,
    rebookingUrl: wifiPage.rebookingUrl,
    rebookingLabel,
    wantsInquiry: wifiPage.rebookingMode === "inquiry_form",
  };
}
