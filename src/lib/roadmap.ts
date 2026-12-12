import { db } from "@/prisma/db";

export const ROADMAP_STATUSES = [
  "backlog",
  "planned",
  "in_progress",
  "shipped",
] as const;

export type RoadmapStatus = (typeof ROADMAP_STATUSES)[number];

export const ROADMAP_CATEGORIES = [
  "growth",
  "booking",
  "guest_ux",
  "ops",
  "integrations",
] as const;

export type RoadmapCategory = (typeof ROADMAP_CATEGORIES)[number];

export interface RoadmapCardDTO {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  category: string;
  votes: number;
  metricKey: string | null;
  position: number;
  createdAt: string;
}

export interface LiveMetrics {
  properties: number;
  directBookingPagesOn: number;
  guests: number;
  wifiScans: number;
  confirmedBookings: number;
  inquiries: number;
  promos: number;
  upsells: number;
  upsellOrders: number;
  waitlist: number;
  openFeedback: number;
  webhooks: number;
  openTasks: number;
  doneTasks: number;
  messagesSent: number;
}

const DEFAULT_SEED_ITEMS: {
  title: string;
  description: string;
  status: RoadmapStatus;
  priority: "low" | "medium" | "high";
  category: RoadmapCategory;
  votes: number;
  metricKey: string | null;
}[] = [
  {
    title: "Per-Property Direct Booking Storefronts",
    description:
      "Toggleable /book/[slug] storefronts with live pricing, availability checks, and Stripe deposit checkout.",
    status: "shipped",
    priority: "high",
    category: "booking",
    votes: 24,
    metricKey: "direct_bookings",
  },
  {
    title: "QR Wi-Fi Capture & Group Guest Tagging",
    description:
      "Capture every adult guest in a stay with consent logging and native Wi-Fi QR unlock.",
    status: "shipped",
    priority: "high",
    category: "growth",
    votes: 31,
    metricKey: "wifi_captures",
  },
  {
    title: "Promo Codes, In-Stay Upsells & Date Waitlist",
    description:
      "Boost direct conversion with promo/referral codes, paid add-ons, and cancellation waitlist alerts.",
    status: "shipped",
    priority: "medium",
    category: "growth",
    votes: 18,
    metricKey: "promos",
  },
  {
    title: "Review Shield Private Feedback Inbox",
    description:
      "Intercept sub-4-star ratings before they hit public OTAs with instant SMS alerts and resolution tracking.",
    status: "shipped",
    priority: "high",
    category: "guest_ux",
    votes: 19,
    metricKey: "feedback",
  },
  {
    title: "Signed Webhooks & Zapier Integration",
    description:
      "Dispatch HMAC-SHA256 signed JSON events on guest capture, bookings, check-ins, and cleaner issues.",
    status: "shipped",
    priority: "medium",
    category: "integrations",
    votes: 14,
    metricKey: "webhooks",
  },
  {
    title: "Auto-Generated Turnover Tasks & Photo Proof",
    description:
      "Create cleaner tasks automatically from iCal checkouts with photo proof and maintenance flags.",
    status: "in_progress",
    priority: "high",
    category: "ops",
    votes: 22,
    metricKey: "tasks",
  },
  {
    title: "Two-Way SMS Guest Inbox & Flash Gap Offers",
    description:
      "Send targeted SMS gap-fill offers and reply to guest texts directly from their CRM timeline.",
    status: "in_progress",
    priority: "high",
    category: "growth",
    votes: 27,
    metricKey: "messages",
  },
  {
    title: "Multi-Photo Property Gallery Uploader",
    description:
      "Direct image uploads with drag-to-reorder gallery for /book/[slug] storefronts.",
    status: "planned",
    priority: "high",
    category: "booking",
    votes: 16,
    metricKey: "direct_bookings",
  },
  {
    title: "Interactive Availability Calendar Picker",
    description:
      "Visual month grid on /book/[slug] graying out booked dates and highlighting seasonal rates.",
    status: "planned",
    priority: "high",
    category: "guest_ux",
    votes: 21,
    metricKey: "waitlist",
  },
  {
    title: "Airbnb / VRBO Unified Messaging Sync",
    description:
      "Pull OTA reservation messages alongside direct email/SMS conversations.",
    status: "backlog",
    priority: "medium",
    category: "integrations",
    votes: 15,
    metricKey: "inquiries",
  },
  {
    title: "Dynamic Pricing Sync (PriceLabs / Wheelhouse)",
    description:
      "Import daily market-adjusted nightly rates automatically into direct booking quotes.",
    status: "backlog",
    priority: "medium",
    category: "booking",
    votes: 19,
    metricKey: "direct_bookings",
  },
  {
    title: "Owner Payout Statements & Co-Host Splits",
    description:
      "Monthly PDF revenue statements with automatic co-host commission tracking.",
    status: "backlog",
    priority: "low",
    category: "ops",
    votes: 11,
    metricKey: "upsells",
  },
  {
    title: "Apple Pay & Google Pay Express Checkout",
    description:
      "One-tap mobile wallet checkout on /book/[slug] to lift mobile direct-booking conversion.",
    status: "planned",
    priority: "high",
    category: "booking",
    votes: 26,
    metricKey: "direct_bookings",
  },
  {
    title: "Automated Guest ID Verification (Stripe Identity)",
    description:
      "Verify government ID and selfie match automatically after a direct booking deposit.",
    status: "planned",
    priority: "high",
    category: "booking",
    votes: 23,
    metricKey: "direct_bookings",
  },
  {
    title: "Seasonal Holiday Campaign Templates",
    description:
      "Pre-written Memorial Day, July 4th, Leaf Peeping, and Ski Season win-back email & SMS templates.",
    status: "planned",
    priority: "medium",
    category: "growth",
    votes: 17,
    metricKey: "messages",
  },
  {
    title: "WhatsApp Guest Messaging & Check-In Alerts",
    description:
      "Reach international and mobile-first guests on WhatsApp with guide links and door codes.",
    status: "backlog",
    priority: "high",
    category: "guest_ux",
    votes: 20,
    metricKey: "messages",
  },
  {
    title: "Smart Thermostat Auto-Eco Mode Between Stays",
    description:
      "Automatically set Ecobee/Nest to eco mode on checkout and pre-heat/cool before check-in.",
    status: "backlog",
    priority: "medium",
    category: "ops",
    votes: 14,
    metricKey: "tasks",
  },
  {
    title: "Noise & Occupancy Sensor Alerts (Minut)",
    description:
      "Trigger gentle automated guest SMS nudges when decibel thresholds are exceeded late at night.",
    status: "backlog",
    priority: "medium",
    category: "ops",
    votes: 12,
    metricKey: "tasks",
  },
  {
    title: "Multi-Property Portfolio Landing Page",
    description:
      "A single branded storefront listing all of your enabled direct-booking properties with date search.",
    status: "in_progress",
    priority: "high",
    category: "booking",
    votes: 29,
    metricKey: "direct_bookings",
  },
  {
    title: "Gift Cards & Stay Vouchers for Past Guests",
    description:
      "Let past guests buy branded stay gift cards for friends and family redeemable on /book/[slug].",
    status: "planned",
    priority: "medium",
    category: "growth",
    votes: 16,
    metricKey: "promos",
  },
  {
    title: "Automated Local Tax Remittance Reports",
    description:
      "Monthly CSV & PDF breakdown of lodging, county, and state taxes collected on direct bookings.",
    status: "backlog",
    priority: "medium",
    category: "ops",
    votes: 18,
    metricKey: "direct_bookings",
  },
  {
    title: "AI-Drafted Guest Inquiry & Review Replies",
    description:
      "One-click personalized replies to repeat-stay requests and Review Shield private feedback.",
    status: "in_progress",
    priority: "high",
    category: "guest_ux",
    votes: 25,
    metricKey: "inquiries",
  },
  {
    title: "Split-Payment Links for Group Cabin Stays",
    description:
      "Let group trip organizers split the deposit and balance across multiple guests in one click.",
    status: "planned",
    priority: "high",
    category: "booking",
    votes: 24,
    metricKey: "direct_bookings",
  },
  {
    title: "Branded Welcome Video on Wi-Fi Portal",
    description:
      "Embed a 30-second host welcome video and hot tub / fireplace walkthrough right after Wi-Fi unlock.",
    status: "backlog",
    priority: "low",
    category: "guest_ux",
    votes: 13,
    metricKey: "wifi_captures",
  },
  {
    title: "Inventory & Restock Par-Level Tracking",
    description:
      "Track linens, coffee pods, and toiletries per property with low-stock alerts from cleaners.",
    status: "planned",
    priority: "medium",
    category: "ops",
    votes: 15,
    metricKey: "tasks",
  },
  {
    title: "Google Vacation Rentals Direct Booking Feed",
    description:
      "Publish direct-booking availability and rates to Google Travel for commission-free traffic.",
    status: "backlog",
    priority: "high",
    category: "integrations",
    votes: 28,
    metricKey: "direct_bookings",
  },
  {
    title: "VIP Loyalty Tiers & Automatic Return Perks",
    description:
      "Auto-tag 2+ stay guests as VIP with automatic late checkout and exclusive promo codes.",
    status: "in_progress",
    priority: "medium",
    category: "growth",
    votes: 21,
    metricKey: "promos",
  },
];

export async function loadRoadmapData(organizationId: string): Promise<{
  items: RoadmapCardDTO[];
  metrics: LiveMetrics;
  updatedAt: string;
}> {
  let rows = await db.orm.public.RoadmapItem.where({ organizationId })
    .orderBy((r) => r.position.asc())
    .all();

  if (rows.length === 0) {
    for (let i = 0; i < DEFAULT_SEED_ITEMS.length; i++) {
      const seed = DEFAULT_SEED_ITEMS[i];
      await db.orm.public.RoadmapItem.create({
        organizationId,
        title: seed.title,
        description: seed.description,
        status: seed.status,
        priority: seed.priority,
        category: seed.category,
        votes: seed.votes,
        metricKey: seed.metricKey,
        position: i,
      });
    }
    rows = await db.orm.public.RoadmapItem.where({ organizationId })
      .orderBy((r) => r.position.asc())
      .all();
  }

  const [
    properties,
    guestsAgg,
    bookings,
    inquiriesAgg,
    promosAgg,
    upsellsAgg,
    upsellOrdersAgg,
    waitlistAgg,
    openFeedbackAgg,
    webhooksAgg,
    tasks,
    messagesAgg,
  ] = await Promise.all([
    db.orm.public.Property.where({ organizationId }).all(),
    db.orm.public.Guest.where({ organizationId }).aggregate((a) => ({ count: a.count() })),
    db.orm.public.Booking.where({ organizationId }).all(),
    db.orm.public.RepeatInquiry.where({ organizationId }).aggregate((a) => ({ count: a.count() })),
    db.orm.public.PromoCode.where({ organizationId, isActive: true }).aggregate((a) => ({ count: a.count() })),
    db.orm.public.Upsell.where({ organizationId, isActive: true }).aggregate((a) => ({ count: a.count() })),
    db.orm.public.UpsellOrder.where({ organizationId, status: "paid" }).aggregate((a) => ({ count: a.count() })),
    db.orm.public.WaitlistEntry.where({ organizationId }).aggregate((a) => ({ count: a.count() })),
    db.orm.public.ReviewFeedback.where({ organizationId, status: "open" }).aggregate((a) => ({ count: a.count() })),
    db.orm.public.WebhookEndpoint.where({ organizationId, isActive: true }).aggregate((a) => ({ count: a.count() })),
    db.orm.public.Task.where({ organizationId }).all(),
    db.orm.public.OutboundMessage.where({ organizationId }).aggregate((a) => ({ count: a.count() })),
  ]);

  const propIds = properties.map((p) => p.id);
  const wifiScansAgg =
    propIds.length > 0
      ? await db.orm.public.WifiScan.where((s) => s.propertyId.in(propIds)).aggregate((a) => ({
          count: a.count(),
        }))
      : { count: 0 };

  const metrics: LiveMetrics = {
    properties: properties.length,
    directBookingPagesOn: properties.filter((p) => p.directBookingEnabled).length,
    guests: guestsAgg.count,
    wifiScans: wifiScansAgg.count,
    confirmedBookings: bookings.filter((b) => b.status === "confirmed").length,
    inquiries: inquiriesAgg.count,
    promos: promosAgg.count,
    upsells: upsellsAgg.count,
    upsellOrders: upsellOrdersAgg.count,
    waitlist: waitlistAgg.count,
    openFeedback: openFeedbackAgg.count,
    webhooks: webhooksAgg.count,
    openTasks: tasks.filter((t) => t.status !== "done").length,
    doneTasks: tasks.filter((t) => t.status === "done").length,
    messagesSent: messagesAgg.count,
  };

  return {
    items: rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      status: r.status,
      priority: r.priority,
      category: r.category,
      votes: r.votes,
      metricKey: r.metricKey,
      position: r.position,
      createdAt: new Date(r.createdAt).toISOString(),
    })),
    metrics,
    updatedAt: new Date().toISOString(),
  };
}
