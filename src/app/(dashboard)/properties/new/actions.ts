"use server";

import { redirect } from "next/navigation";
import { db } from "@/prisma/db";
import { requireMembership } from "@/lib/auth";
import { uniqueSlug } from "@/lib/slugify";

function clean(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

function validUrl(value: string) {
  return !value || value.startsWith("http://") || value.startsWith("https://");
}

export async function createPropertyAction(formData: FormData) {
  const { org } = await requireMembership();

  const name = clean(formData.get("name"));
  const directBookingUrl = clean(formData.get("directBookingUrl")) || null;
  const icalUrl = clean(formData.get("icalUrl")) || null;

  if (!name) redirect("/properties/new?error=name");
  if (!validUrl(directBookingUrl ?? "") || !validUrl(icalUrl ?? "")) {
    redirect("/properties/new?error=url");
  }

  const marketType = clean(formData.get("marketType")) || "drive_to";

  const property = await db.orm.public.Property.create({
    organizationId: org.id,
    name,
    slug: uniqueSlug(name),
    address: clean(formData.get("address")) || null,
    checkInTime: clean(formData.get("checkInTime")) || "15:00",
    checkOutTime: clean(formData.get("checkOutTime")) || "11:00",
    wifiSsid: clean(formData.get("wifiSsid")) || null,
    wifiPassword: clean(formData.get("wifiPassword")) || null,
    directBookingUrl,
    icalUrl,
    lastIcalSync: null,
    marketType: ["drive_to", "urban", "other"].includes(marketType)
      ? marketType
      : "drive_to",
    isActive: true,
    setupQrPrintedAt: null,
    setupPasswordRemovedAt: null,
  });

  // Auto-create a WifiPage for this property
  await db.orm.public.WifiPage.create({
    propertyId: property.id,
    logoUrl: null,
    brandColor: "#3B82F6",
    headlineText: `Welcome to ${name}! Get the Wi-Fi Password`,
    bodyText:
      "Enter your info below to instantly reveal the password and get the best local recommendations.",
    ctaText: "Reveal Password & Check In",
    consentText:
      "I agree to receive occasional offers and updates from the host. You can unsubscribe anytime.",
    rebookingMode: directBookingUrl ? "direct_link" : "inquiry_form",
    rebookingUrl: directBookingUrl,
    rebookingLabel: "Book Again & Save 10%",
    seqThankYouDays: 1,
    seqRebook1Days: 180,
    seqRebook2Days: 305,
    seqReviewDays: 3,
    reviewRequestEnabled: true,
  });

  redirect(`/properties/${property.id}`);
}
