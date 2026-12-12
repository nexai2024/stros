"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser, requireOwner } from "@/lib/auth";
import { getRequestAppUrl } from "@/lib/app-url";
import { db } from "@/prisma/db";
import { uniqueSlug } from "@/lib/slugify";
import { isValidDomain } from "@/lib/guest-url";
import {
  createBillingPortalSession,
  createSubscriptionCheckout,
  stripeConfigured,
} from "@/lib/stripe";

export async function updateWorkspaceSettingsAction(formData: FormData) {
  const { org } = await requireOwner();

  const phoneRaw = String(formData.get("notifyPhone") ?? "").trim();
  const goalRaw = Number(formData.get("monthlyGuestGoal") ?? 0);
  const domainRaw = String(formData.get("customDomain") ?? "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "")
    .toLowerCase();

  if (phoneRaw && !/^[+]?[0-9 ()-]{7,20}$/.test(phoneRaw)) {
    redirect("/settings?error=phone");
  }

  if (!Number.isFinite(goalRaw) || goalRaw < 1 || goalRaw > 500) {
    redirect("/settings?error=goal");
  }

  if (domainRaw && !isValidDomain(domainRaw)) {
    redirect("/settings?error=domain");
  }

  await db.orm.public.Organization.where({ id: org.id }).update({
    notifyPhone: phoneRaw || null,
    monthlyGuestGoal: Math.round(goalRaw),
    customDomain: domainRaw || null,
  });

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/wifi");
  redirect("/settings?saved=1");
}

export async function renameOrgAction(formData: FormData) {
  const { org } = await requireOwner();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;

  await db.orm.public.Organization.where({ id: org.id }).update({ name });
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  redirect("/settings?saved=1");
}

export async function loadDemoDataAction() {
  const { org } = await requireOwner();

  const existing = await db.orm.public.Property.where({
    organizationId: org.id,
  }).first();
  if (existing) redirect("/settings?demo=exists");

  const property = await db.orm.public.Property.create({
    organizationId: org.id,
    name: "Demo Lake Cabin",
    slug: uniqueSlug("demo-lake-cabin"),
    address: "12 Pine Shore Rd, Lake George, NY",
    timezone: "America/New_York",
    wifiSsid: "CabinGuest",
    wifiPassword: "sunrise2026",
    checkInTime: "16:00",
    checkOutTime: "11:00",
    directBookingUrl: null,
    icalUrl: null,
    lastIcalSync: null,
    marketType: "drive_to",
    setupQrPrintedAt: null,
    setupPasswordRemovedAt: null,
    isActive: true,
  });

  await db.orm.public.WifiPage.create({
    propertyId: property.id,
    logoUrl: null,
    brandColor: "#0F766E",
    headlineText: "Welcome to the cabin! Get the Wi-Fi password",
    bodyText:
      "Enter your email to reveal the password and get our favorite lake spots.",
    ctaText: "Reveal password",
    consentText:
      "I agree to receive occasional updates from the host. Unsubscribe anytime.",
    rebookingMode: "inquiry_form",
    rebookingUrl: null,
    rebookingLabel: "Book the cabin again",
    localTips:
      "Sunrise paddle: launch from the dock at 6am.\nBest breakfast: Lakeview Diner, 8 minutes north.\nFirewood: the shed behind the porch.",
    seqThankYouDays: 1,
    seqRebook1Days: 180,
    seqRebook2Days: 305,
    seqReviewDays: 3,
    reviewRequestEnabled: true,
  });

  const guests = [
    {
      firstName: "Dana",
      email: "dana.demo@example.com",
      notes: "Repeat guest. Two kids, loves the kayak.",
    },
    {
      firstName: "Miguel",
      email: "miguel.demo@example.com",
      notes: null,
    },
  ];

  for (const g of guests) {
    try {
      await db.orm.public.Guest.create({
        organizationId: org.id,
        email: g.email,
        phone: null,
        firstName: g.firstName,
        lastName: null,
        source: "wifi",
        otaMasked: false,
        notes: g.notes,
        unsubscribeToken: null,
        optOutAt: null,
      });
    } catch {
      // A demo email may already exist. Skip it.
    }
  }

  const tasks = [
    "Strip beds and start laundry",
    "Restock coffee and paper towels",
    "Check the dock lights",
  ];

  for (const title of tasks) {
    await db.orm.public.Task.create({
      organizationId: org.id,
      propertyId: property.id,
      title,
      notes: null,
      dueDate: null,
      status: "open",
      completedAt: null,
    });
  }

  await db.orm.public.RepeatInquiry.create({
    organizationId: org.id,
    propertyId: property.id,
    guestId: null,
    name: "Dana Whitfield",
    email: "dana.demo@example.com",
    phone: null,
    checkIn: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
    checkOut: new Date(Date.now() + 49 * 24 * 60 * 60 * 1000),
    guests: 4,
    message: "Same week as last summer, if it is open.",
    status: "new",
    notes: "Quote $220 a night.",
  });

  revalidatePath("/dashboard");
  revalidatePath("/properties");
  revalidatePath("/tasks");
  revalidatePath("/inquiries");
  redirect("/dashboard");
}


export async function startSubscriptionAction(formData: FormData) {
  const { org } = await requireOwner();
  const user = await getCurrentUser();
  const plan = String(formData.get("plan") ?? "starter") === "pro" ? "pro" : "starter";

  if (!stripeConfigured() || !user?.email) {
    redirect("/settings?error=billing_unconfigured");
  }

  const propAgg = await db.orm.public.Property.where({
    organizationId: org.id,
  }).aggregate((a) => ({ count: a.count() }));

  const origin = await getRequestAppUrl();
  const session = await createSubscriptionCheckout({
    organizationId: org.id,
    customerEmail: user.email,
    propertyCount: propAgg.count,
    plan,
    successUrl: `${origin}/settings?saved=1`,
    cancelUrl: `${origin}/settings`,
  });

  redirect(session.url);
}

export async function openBillingPortalAction() {
  const { org } = await requireOwner();
  if (!stripeConfigured() || !org.stripeCustomerId) {
    redirect("/settings?error=billing_unconfigured");
  }

  const origin = await getRequestAppUrl();
  const portal = await createBillingPortalSession({
    customerId: org.stripeCustomerId,
    returnUrl: `${origin}/settings`,
  });

  redirect(portal.url);
}
