"use server";

import { db } from "@/prisma/db";
import { scheduleWifiSequence } from "@/modules/wifi-capture/sequences";
import { headers } from "next/headers";
import { generateQrDataUrl } from "@/lib/qr";
import { dispatchWebhookEvent } from "@/lib/webhooks";
import { sendSms } from "@/lib/sms";
import { createUpsellSession, stripeConfigured } from "@/lib/stripe";
import { resolveGuestUrl } from "@/lib/guest-url";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export interface CaptureResult {
  success: boolean;
  error?: string;
  wifiPassword?: string;
  wifiSsid?: string;
  nativeWifiQr?: string | null;
  rebookingMode?: string;
  rebookingUrl?: string | null;
  rebookingLabel?: string;
  wantsInquiry?: boolean;
  guestEmail?: string;
  guestName?: string | null;
  upsells?: { id: string; title: string; description: string | null; price: number }[];
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const CONSENT_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function captureGuestAction(
  formData: FormData
): Promise<CaptureResult> {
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

  // Find current active stay (for multi-guest group stay tagging).
  const today = new Date();
  const currentStay = await db.orm.public.Stay.where({
    propertyId,
    status: "confirmed",
  })
    .where((s) => s.checkIn.lte(today))
    .where((s) => s.checkOut.gte(today))
    .first();

  const existing = await db.orm.public.Guest.where({
    organizationId: property.organizationId,
    email,
  }).first();

  const stayGroupId =
    currentStay && currentStay.guestId && currentStay.guestId !== existing?.id
      ? currentStay.id
      : null;

  let guest;
  if (existing) {
    guest = existing;
    if (phone || firstName || stayGroupId) {
      await db.orm.public.Guest.where({ id: existing.id }).update({
        phone: phone ?? existing.phone,
        firstName: firstName ?? existing.firstName,
        stayGroupId: stayGroupId ?? existing.stayGroupId,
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
      stayGroupId,
    });
  }

  // Tags and notes carry forward: a returning guest who scans with a new email
  // or the same phone number keeps the history the host wrote last time.
  if ((guest.tags ?? []).length === 0 && !guest.notes) {
    const candidates = phone
      ? [
          await db.orm.public.Guest.where({
            organizationId: property.organizationId,
            phone,
          }).first(),
          existing ?? null,
        ]
      : [existing ?? null];

    const source = candidates.find(
      (c) => c && c.id !== guest.id && ((c.tags ?? []).length > 0 || c.notes)
    );

    if (source) {
      await db.orm.public.Guest.where({ id: guest.id }).update({
        tags: source.tags ?? [],
        notes: source.notes ?? null,
      });
      guest.tags = source.tags ?? [];
      guest.notes = source.notes ?? null;
    }
  }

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

  if (currentStay && !currentStay.guestId) {
    await db.orm.public.Stay.where({ id: currentStay.id }).update({
      guestId: guest.id,
    });
  }

  await scheduleWifiSequence({
    guestId: guest.id,
    wifiPageId,
    stayId: currentStay?.id,
    checkoutDate: currentStay?.checkOut ?? undefined,
  });

  await dispatchWebhookEvent(property.organizationId, "guest.captured", {
    guestId: guest.id,
    propertyId: property.id,
    email,
    firstName,
    phone,
    isGroupGuest: Boolean(stayGroupId),
  });

  const rebookingLabel = /\d+\s*%/.test(wifiPage.rebookingLabel)
    ? wifiPage.rebookingLabel.replace(/\d+\s*%/, `${wifiPage.discountPercent}%`)
    : wifiPage.rebookingLabel;

  const nativeWifiQr =
    property.wifiSsid && property.wifiPassword
      ? await generateQrDataUrl(
          `WIFI:T:WPA;S:${property.wifiSsid};P:${property.wifiPassword};;`
        )
      : null;

  const upsells = await db.orm.public.Upsell.where({
    propertyId: property.id,
    isActive: true,
  }).all();

  return {
    success: true,
    wifiPassword: property.wifiPassword ?? "",
    wifiSsid: property.wifiSsid ?? "",
    nativeWifiQr,
    rebookingMode: wifiPage.rebookingMode,
    rebookingUrl: wifiPage.rebookingUrl,
    rebookingLabel,
    wantsInquiry: wifiPage.rebookingMode === "inquiry_form",
    guestEmail: email,
    guestName: firstName,
    upsells: upsells.map((u) => ({
      id: u.id,
      title: u.title,
      description: u.description,
      price: u.price,
    })),
  };
}

export async function guestCheckInStatusAction(formData: FormData) {
  const propertyId = String(formData.get("propertyId") ?? "");
  const email = String(formData.get("email") ?? "").toLowerCase().trim();
  const status = String(formData.get("status") ?? "") === "checked_out" ? "checked_out" : "arrived";

  const rawArrivalTime = String(formData.get("arrivalTime") ?? "").trim();
  const arrivalTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(rawArrivalTime)
    ? rawArrivalTime
    : null;
  const rawCarCount = String(formData.get("carCount") ?? "").trim();
  const parsedCars = rawCarCount === "" ? NaN : Number(rawCarCount);
  const carCount = Number.isInteger(parsedCars)
    ? Math.max(0, Math.min(20, parsedCars))
    : null;

  const property = await db.orm.public.Property.where({ id: propertyId }).first();
  if (!property) return { ok: false };

  const org = await db.orm.public.Organization.where({
    id: property.organizationId,
  }).first();

  const booking = email
    ? await db.orm.public.Booking.where({
        propertyId: property.id,
        email,
        status: "confirmed",
      })
        .orderBy((b) => b.checkIn.desc())
        .first()
    : null;

  if (booking) {
    await db.orm.public.Booking.where({ id: booking.id }).update({
      checkInStatus: status,
      ...(status === "arrived" ? { arrivedAt: new Date() } : { checkedOutAt: new Date() }),
      ...(arrivalTime !== null ? { arrivalTime } : {}),
      ...(carCount !== null ? { carCount } : {}),
    });
  }

  // OTA guests have a Stay instead of a direct Booking. Save the check-in
  // details on the current stay too so the host still sees them.
  if (email && (arrivalTime !== null || carCount !== null)) {
    const guest = await db.orm.public.Guest.where({
      organizationId: property.organizationId,
      email,
    }).first();
    if (guest) {
      const today = new Date();
      const currentStay = await db.orm.public.Stay.where({
        propertyId: property.id,
        guestId: guest.id,
        status: "confirmed",
      })
        .where((s) => s.checkIn.lte(today))
        .where((s) => s.checkOut.gte(today))
        .first();
      if (currentStay) {
        await db.orm.public.Stay.where({ id: currentStay.id }).update({
          ...(arrivalTime !== null ? { arrivalTime } : {}),
          ...(carCount !== null ? { carCount } : {}),
        });
      }
    }
  }

  const details = [
    arrivalTime ? `arrival ${arrivalTime}` : null,
    carCount !== null ? `${carCount} car${carCount === 1 ? "" : "s"}` : null,
  ]
    .filter(Boolean)
    .join(", ");

  if (org?.notifyPhone) {
    await sendSms({
      to: org.notifyPhone,
      body:
        status === "checked_out"
          ? `${property.name}: Guest (${email || "current stay"}) just checked out! Turnover can begin.`
          : `${property.name}: Guest (${email || "current stay"}) has arrived safely${details ? ` (${details})` : ""}.`,
      organizationId: property.organizationId,
      sourceModule: "guest-status",
    });
  }

  await dispatchWebhookEvent(
    property.organizationId,
    status === "checked_out" ? "guest.checked_out" : "guest.checked_in",
    {
      propertyId: property.id,
      propertyName: property.name,
      guestEmail: email,
      bookingId: booking?.id ?? null,
      arrivalTime,
      carCount,
    }
  );

  revalidatePath("/bookings");
  revalidatePath("/guests");
  revalidatePath("/calendar");

  return { ok: true, status, arrivalTime, carCount };
}

export async function buyUpsellAction(formData: FormData) {
  const upsellId = String(formData.get("upsellId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const guestEmail = String(formData.get("guestEmail") ?? "").toLowerCase().trim();
  const guestName = String(formData.get("guestName") ?? "").trim() || null;

  const upsell = await db.orm.public.Upsell.where({ id: upsellId }).first();
  if (!upsell || !upsell.isActive || !guestEmail) redirect(`/w/${slug}`);

  const org = await db.orm.public.Organization.where({
    id: upsell.organizationId,
  }).first();

  const order = await db.orm.public.UpsellOrder.create({
    organizationId: upsell.organizationId,
    propertyId: upsell.propertyId,
    upsellId: upsell.id,
    guestEmail,
    guestName,
    amount: upsell.price,
    status: "pending",
  });

  const base = await resolveGuestUrl(org ?? { customDomain: null }, `/w/${slug}`);
  if (stripeConfigured()) {
    try {
      const session = await createUpsellSession({
        upsellOrderId: order.id,
        amount: upsell.price,
        productName: upsell.title,
        customerEmail: guestEmail,
        successUrl: `${base}?upsell=paid`,
        cancelUrl: base,
      });
      await db.orm.public.UpsellOrder.where({ id: order.id }).update({
        stripeSessionId: session.id,
      });
      redirect(session.url);
    } catch {
      // Fallback below
    }
  }

  redirect(`${base}?upsell=requested`);
}
