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

  const [guests, inquiries, stayTotals] = await Promise.all([
    db.orm.public.Guest.where({ organizationId: org.id }).all(),
    db.orm.public.RepeatInquiry.where({ organizationId: org.id }).all(),
    db.orm.public.Stay.where({ organizationId: org.id }).aggregate((a) => ({
      count: a.count(),
    })),
  ]);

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
    { label: "Properties", value: properties.length, href: "/properties" },
    { label: "Guests Captured", value: guests.length, href: "/guests" },
    { label: "Repeat Requests", value: inquiries.length, href: "/inquiries" },
    { label: "Open Requests", value: newInquiryCount, href: "/inquiries" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-zinc-900 mb-1">Dashboard</h1>
      <p className="text-sm text-zinc-500 mb-8">{org.name}</p>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="rounded-2xl border border-zinc-200 bg-white p-6 hover:border-blue-200 transition-colors"
          >
            <p className="text-3xl font-bold text-zinc-900">{s.value}</p>
            <p className="text-sm text-zinc-500 mt-1">{s.label}</p>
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

      <div className="rounded-2xl border border-zinc-200 bg-white p-6">
        <h2 className="font-semibold text-zinc-900 mb-4">Quick Actions</h2>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/properties/new"
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            + Add Property
          </Link>
          <Link
            href="/wifi"
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            📶 Wi-Fi Capture
          </Link>
          <Link
            href="/calendar"
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            📅 Occupancy
          </Link>
          <Link
            href="/bookings"
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            💳 Bookings
          </Link>
          <Link
            href="/guests"
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            👥 Guest List
          </Link>
          <Link
            href="/inquiries"
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            🏡 Repeat Requests
          </Link>
        </div>
        <p className="mt-4 text-xs text-zinc-400">
          {stayTotals.count} stay{stayTotals.count === 1 ? "" : "s"} tracked from iCal.
        </p>
      </div>
    </div>
  );
}
