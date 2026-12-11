import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { Analytics } from "@/components/analytics";
import { SetupChecklist } from "@/components/setup-checklist";
import Link from "next/link";

function startOfWeek(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return d;
}

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export default async function DashboardPage() {
  const { org } = await requireManager();

  const properties = await db.orm.public.Property.where({
    organizationId: org.id,
  })
    .orderBy((p) => p.createdAt.asc())
    .all();

  const propertyIds = properties.map((p) => p.id);

  const wifiPages = propertyIds.length
    ? await db.orm.public.WifiPage.where((w) => w.propertyId.in(propertyIds)).all()
    : [];

  const scans = propertyIds.length
    ? await db.orm.public.WifiScan.where((s) => s.propertyId.in(propertyIds)).all()
    : [];

  const [guests, inquiries, stayTotals, bookings, upsellOrders, openFeedback] =
    await Promise.all([
      db.orm.public.Guest.where({ organizationId: org.id }).all(),
      db.orm.public.RepeatInquiry.where({ organizationId: org.id }).all(),
      db.orm.public.Stay.where({ organizationId: org.id }).aggregate((a) => ({
        count: a.count(),
      })),
      db.orm.public.Booking.where({
        organizationId: org.id,
        status: "confirmed",
      }).all(),
      db.orm.public.UpsellOrder.where({
        organizationId: org.id,
        status: "paid",
      }).all(),
      db.orm.public.ReviewFeedback.where({
        organizationId: org.id,
        status: "open",
      }).all(),
    ]);

  const directBookingRevenue = bookings.reduce((s, b) => s + b.totalAmount, 0);
  const upsellRevenue = upsellOrders.reduce((s, u) => s + u.amount, 0);
  const totalDirectRevenue = directBookingRevenue + upsellRevenue;
  const estimatedOtaSaved = Math.round(directBookingRevenue * 0.15);
  const groupGuestsCaptured = guests.filter((g) => Boolean(g.stayGroupId)).length;

  const hasInquiryCta =
    wifiPages.length > 0 &&
    wifiPages.every((p) => p.rebookingMode === "inquiry_form" || p.rebookingUrl);

  // ── Monthly goal ───────────────────────────────────────────────────────────
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const capturedThisMonth = guests.filter(
    (g) => new Date(g.createdAt) >= monthStart
  ).length;

  // ── Funnel numbers ─────────────────────────────────────────────────────────
  const thisWeek = startOfWeek(new Date());
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(thisWeek, -7 * (7 - i));
    return {
      start,
      label: new Date(start).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      count: 0,
    };
  });

  for (const scan of scans) {
    const created = new Date(scan.createdAt);
    for (let i = weeks.length - 1; i >= 0; i--) {
      if (created >= weeks[i].start) {
        weeks[i].count++;
        break;
      }
    }
  }

  // Last 14 days: scans vs captures, so a host can see where guests quit.
  const today = startOfDay(now);
  const days = Array.from({ length: 14 }, (_, i) => {
    const start = addDays(today, -(13 - i));
    return {
      start,
      label: start.toLocaleDateString(undefined, {
        weekday: "short",
        day: "numeric",
      }),
      scans: 0,
      captures: 0,
    };
  });

  for (const scan of scans) {
    const created = new Date(scan.createdAt);
    for (let i = days.length - 1; i >= 0; i--) {
      if (created >= days[i].start) {
        days[i].scans++;
        if (scan.converted) days[i].captures++;
        break;
      }
    }
  }

  const converted = scans.filter((s) => s.converted).length;
  const conversion =
    scans.length > 0 ? Math.round((converted / scans.length) * 100) : null;

  const optOuts = guests.filter((g) => g.optOutAt).length;
  const booked = inquiries.filter((i) => i.status === "booked").length;
  const newInquiryCount = inquiries.filter((i) => i.status === "new").length;

  // Best property = most captured emails (converted scans).
  const conversionsByProperty = new Map<string, number>();
  for (const scan of scans) {
    if (!scan.converted) continue;
    conversionsByProperty.set(
      scan.propertyId,
      (conversionsByProperty.get(scan.propertyId) ?? 0) + 1
    );
  }
  let bestPropertyId: string | null = null;
  let bestCount = 0;
  for (const [id, count] of conversionsByProperty) {
    if (count > bestCount) {
      bestCount = count;
      bestPropertyId = id;
    }
  }
  const bestProperty =
    properties.find((p) => p.id === bestPropertyId)?.name ?? null;

  const stats = [
    {
      label: "Properties",
      value: properties.length,
      href: "/properties",
      accent: "text-slate-900",
    },
    {
      label: "Guests Captured",
      value: guests.length,
      href: "/guests",
      accent: "text-blue-600",
    },
    {
      label: "Repeat Requests",
      value: inquiries.length,
      href: "/inquiries",
      accent: "text-slate-900",
    },
    {
      label: "Open Requests",
      value: newInquiryCount,
      href: "/inquiries",
      accent: newInquiryCount > 0 ? "text-amber-600" : "text-slate-900",
    },
  ];

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-1">{org.name}</p>
        </div>
        <Link
          href="/properties/new"
          className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 transition-colors"
        >
          + Add Property
        </Link>
      </div>

      {openFeedback.length > 0 && (
        <Link
          href="/feedback"
          className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-sm text-amber-950 hover:bg-amber-100/70 transition-colors"
        >
          <span>
            <strong>
              {openFeedback.length} open private guest feedback{" "}
              {openFeedback.length === 1 ? "item" : "items"}
            </strong>{" "}
            from Review Shield waiting for follow-up.
          </span>
          <span className="font-semibold text-amber-800 whitespace-nowrap">
            Review now →
          </span>
        </Link>
      )}

      {/* ROI & Direct Fee Savings */}
      <div className="mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-600 to-indigo-600 p-5 text-white shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
            Estimated OTA Fees Saved (15%)
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight">
            ${Math.round(estimatedOtaSaved / 100).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-blue-100">
            From {bookings.length} confirmed direct{" "}
            {bookings.length === 1 ? "booking" : "bookings"}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Direct Revenue + Upsells
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            ${Math.round(totalDirectRevenue / 100).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Includes ${Math.round(upsellRevenue / 100).toLocaleString()} in
            in-stay add-ons
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Group Guests Captured
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-emerald-600">
            {groupGuestsCaptured}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Extra non-booker guests captured via Wi-Fi QR
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="group rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs hover:border-blue-300 hover:shadow-md hover:shadow-slate-900/5 transition-all"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {s.label}
            </p>
            <p className={`mt-2 text-3xl font-bold tracking-tight ${s.accent}`}>
              {s.value}
            </p>
          </Link>
        ))}
      </div>

      <Analytics
        weeks={weeks.map((w) => ({ label: w.label, count: w.count }))}
        totalScans={scans.length}
        captures={guests.length}
        conversion={conversion}
        optOuts={optOuts}
        inquiries={inquiries.length}
        booked={booked}
        bestProperty={bestProperty}
        goal={{ captured: capturedThisMonth, target: org.monthlyGuestGoal }}
        days={days.map((d) => ({
          label: d.label,
          scans: d.scans,
          captures: d.captures,
        }))}
      />

      <SetupChecklist
        properties={properties.map((p) => ({
          id: p.id,
          name: p.name,
          marketType: p.marketType,
          setupQrPrintedAt: p.setupQrPrintedAt,
          setupPasswordRemovedAt: p.setupPasswordRemovedAt,
        }))}
        hasInquiryCta={hasInquiryCta}
      />

      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Quick Actions
        </h2>
        <div className="flex flex-wrap gap-2.5">
          {[
            { href: "/properties/new", label: "Add Property" },
            { href: "/wifi", label: "Wi-Fi Capture" },
            { href: "/calendar", label: "Occupancy Calendar" },
            { href: "/bookings", label: "Direct Bookings" },
            { href: "/guests", label: "Guest List" },
            { href: "/inquiries", label: "Repeat Requests" },
          ].map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2 text-sm font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 transition-colors"
            >
              {action.label}
            </Link>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-500">
          {stayTotals.count} stay{stayTotals.count === 1 ? "" : "s"} tracked
          from iCal.
        </p>
      </div>
    </div>
  );
}
