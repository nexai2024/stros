"use server";

import { revalidatePath } from "next/cache";
import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";
import { syncPropertyIcal } from "@/lib/ical";

function clean(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

function validUrl(value: string) {
  return !value || value.startsWith("http://") || value.startsWith("https://");
}

function parseDollarsToCents(raw: string): number | null {
  const cleaned = raw.replace(/[$,]/g, "").trim();
  if (cleaned === "") return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0 || n > 100000) return null;
  return Math.round(n * 100);
}

export async function syncIcalAction(formData: FormData) {
  const { org } = await requireMembership();
  const propertyId = clean(formData.get("propertyId"));

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) return;

  await syncPropertyIcal(propertyId);
  revalidatePath(`/properties/${propertyId}`);
  revalidatePath("/tasks");
  revalidatePath("/calendar");
}

export async function updatePropertyAction(formData: FormData) {
  const { org } = await requireMembership();
  const propertyId = clean(formData.get("propertyId"));

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) return;

  const directBookingUrl = clean(formData.get("directBookingUrl")) || null;
  const icalUrl = clean(formData.get("icalUrl")) || null;
  if (!validUrl(directBookingUrl ?? "") || !validUrl(icalUrl ?? "")) return;

  const name = clean(formData.get("name")) || property.name;
  const marketType = clean(formData.get("marketType"));

  const nightlyRate =
    formData.has("nightlyRate")
      ? parseDollarsToCents(clean(formData.get("nightlyRate")))
      : property.nightlyRate;
  const weekendNightlyRate =
    formData.has("weekendNightlyRate")
      ? parseDollarsToCents(clean(formData.get("weekendNightlyRate")))
      : property.weekendNightlyRate;
  const cleaningFee =
    formData.has("cleaningFee")
      ? (parseDollarsToCents(clean(formData.get("cleaningFee"))) ?? 0)
      : property.cleaningFee;
  const securityDepositAmount =
    formData.has("securityDepositAmount")
      ? (parseDollarsToCents(clean(formData.get("securityDepositAmount"))) ?? 0)
      : property.securityDepositAmount;

  const taxRaw = Number(clean(formData.get("taxRatePercent")));
  const taxRatePercent =
    formData.has("taxRatePercent") && Number.isFinite(taxRaw)
      ? Math.max(0, Math.min(35, Math.round(taxRaw)))
      : property.taxRatePercent;

  const minRaw = Number(clean(formData.get("minNights")));
  const minNights =
    formData.has("minNights") && Number.isFinite(minRaw)
      ? Math.max(1, Math.min(30, Math.round(minRaw)))
      : property.minNights;

  const lockProvider = clean(formData.get("smartLockProvider"));

  await db.orm.public.Property.where({ id: property.id }).update({
    name,
    address: clean(formData.get("address")) || null,
    checkInTime: clean(formData.get("checkInTime")) || "15:00",
    checkOutTime: clean(formData.get("checkOutTime")) || "11:00",
    marketType: ["drive_to", "urban", "other"].includes(marketType)
      ? marketType
      : property.marketType,
    wifiSsid: clean(formData.get("wifiSsid")) || null,
    wifiPassword: clean(formData.get("wifiPassword")) || null,
    directBookingUrl,
    icalUrl,
    nightlyRate,
    weekendNightlyRate,
    cleaningFee,
    taxRatePercent,
    minNights,
    securityDepositAmount,
    rentalAgreementText: formData.has("rentalAgreementText")
      ? clean(formData.get("rentalAgreementText")) || null
      : property.rentalAgreementText,
    turnoverChecklist: formData.has("turnoverChecklist")
      ? clean(formData.get("turnoverChecklist")) || null
      : property.turnoverChecklist,
    smartLockProvider: formData.has("smartLockProvider")
      ? ["none", "manual", "seam"].includes(lockProvider)
        ? lockProvider
        : null
      : property.smartLockProvider,
    smartLockDeviceId: formData.has("smartLockDeviceId")
      ? clean(formData.get("smartLockDeviceId")) || null
      : property.smartLockDeviceId,
  });

  revalidatePath(`/properties/${property.id}`);
  revalidatePath("/properties");
}

export async function addSeasonalRateAction(formData: FormData) {
  const { org } = await requireMembership();
  const propertyId = clean(formData.get("propertyId"));
  const label = clean(formData.get("label"));
  const startRaw = clean(formData.get("startDate"));
  const endRaw = clean(formData.get("endDate"));
  const rateCents = parseDollarsToCents(clean(formData.get("nightlyRate")));
  const minRaw = clean(formData.get("minNights"));

  if (!propertyId || !label || !startRaw || !endRaw || !rateCents) return;

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) return;

  const startDate = new Date(`${startRaw}T00:00:00Z`);
  const endDate = new Date(`${endRaw}T23:59:59Z`);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
    return;
  }

  await db.orm.public.SeasonalRate.create({
    propertyId: property.id,
    label,
    startDate,
    endDate,
    nightlyRate: rateCents,
    minNights: minRaw ? Math.max(1, Math.round(Number(minRaw))) : null,
  });

  revalidatePath(`/properties/${property.id}`);
}

export async function deleteSeasonalRateAction(formData: FormData) {
  const { org } = await requireMembership();
  const rateId = clean(formData.get("rateId"));
  const propertyId = clean(formData.get("propertyId"));

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) return;

  await db.orm.public.SeasonalRate.where({ id: rateId }).delete();
  revalidatePath(`/properties/${property.id}`);
}

export async function togglePropertyActiveAction(formData: FormData) {
  const { org } = await requireMembership();
  const propertyId = clean(formData.get("propertyId"));

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) return;

  const active = formData.get("active") === "true";

  await db.orm.public.Property.where({ id: property.id }).update({
    isActive: active,
  });

  revalidatePath(`/properties/${property.id}`);
  revalidatePath("/properties");
}


export async function toggleDirectBookingAction(formData: FormData) {
  const { org } = await requireMembership();
  const propertyId = clean(formData.get("propertyId"));

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) return;

  const enabled = formData.get("enabled") === "true";

  await db.orm.public.Property.where({ id: property.id }).update({
    directBookingEnabled: enabled,
  });

  // Keep WifiPage.directBookingEnabled in sync if it exists.
  const wifiPage = await db.orm.public.WifiPage.where({
    propertyId: property.id,
  }).first();
  if (wifiPage) {
    await db.orm.public.WifiPage.where({ id: wifiPage.id }).update({
      directBookingEnabled: enabled,
    });
  }

  revalidatePath("/properties");
  revalidatePath(`/properties/${property.id}`);
  revalidatePath("/bookings");
  revalidatePath(`/book/${property.slug}`);
  revalidatePath(`/w/${property.slug}`);
  revalidatePath(`/w/${property.slug}/book`);
}

export async function updateDirectBookingPageAction(formData: FormData) {
  const { org } = await requireMembership();
  const propertyId = clean(formData.get("propertyId"));

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) return;

  const coverImageUrl = clean(formData.get("coverImageUrl")) || null;
  if (coverImageUrl && !validUrl(coverImageUrl)) return;

  const bedroomsRaw = Number(clean(formData.get("bedrooms")));
  const bathroomsRaw = Number(clean(formData.get("bathrooms")));
  const maxGuestsRaw = Number(clean(formData.get("maxGuests")));
  const depositRaw = Number(clean(formData.get("depositPercent")));

  const amenities = [
    ...new Set(
      clean(formData.get("amenities"))
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean)
    ),
  ];

  const depositPercent = Number.isFinite(depositRaw)
    ? Math.max(5, Math.min(100, Math.round(depositRaw)))
    : property.depositPercent;

  await db.orm.public.Property.where({ id: property.id }).update({
    bookingHeadline: clean(formData.get("bookingHeadline")) || null,
    bookingDescription: clean(formData.get("bookingDescription")) || null,
    coverImageUrl,
    bedrooms: Number.isFinite(bedroomsRaw)
      ? Math.max(0, Math.min(20, Math.round(bedroomsRaw)))
      : property.bedrooms,
    bathrooms: Number.isFinite(bathroomsRaw)
      ? Math.max(1, Math.min(20, Math.round(bathroomsRaw)))
      : property.bathrooms,
    maxGuests: Number.isFinite(maxGuestsRaw)
      ? Math.max(1, Math.min(30, Math.round(maxGuestsRaw)))
      : property.maxGuests,
    depositPercent,
    amenities,
  });

  const wifiPage = await db.orm.public.WifiPage.where({
    propertyId: property.id,
  }).first();
  if (wifiPage) {
    await db.orm.public.WifiPage.where({ id: wifiPage.id }).update({
      depositPercent,
    });
  }

  revalidatePath(`/properties/${property.id}`);
  revalidatePath(`/book/${property.slug}`);
  revalidatePath(`/w/${property.slug}/book`);
}
