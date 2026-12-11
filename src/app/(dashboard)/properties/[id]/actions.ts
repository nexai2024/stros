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

  // Nightly rate is entered in dollars and stored in cents.
  const rateRaw = clean(formData.get("nightlyRate")).replace(/[$,]/g, "");
  let nightlyRate: number | null = property.nightlyRate ?? null;
  if (rateRaw === "") {
    nightlyRate = null;
  } else {
    const dollars = Number(rateRaw);
    if (Number.isFinite(dollars) && dollars >= 0 && dollars <= 100000) {
      nightlyRate = Math.round(dollars * 100);
    }
  }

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
  });

  revalidatePath(`/properties/${property.id}`);
  revalidatePath("/properties");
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
