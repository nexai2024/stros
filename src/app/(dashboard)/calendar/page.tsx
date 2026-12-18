import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";
import Link from "next/link";
import { syncIcalAction } from "@/app/(dashboard)/properties/[id]/actions";
import { SubmitButton } from "@/components/submit-button";

function parseMonthParam(raw?: string): { year: number; month: number } {
  if (raw && /^\d{4}-\d{2}$/.test(raw)) {
    const [y, m] = raw.split("-").map(Number);
    if (y >= 2020 && y <= 2100 && m >= 1 && m <= 12) {
      return { year: y, month: m - 1 };
    }
  }
  const now = new Date();
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() };
}

function monthParam(year: number, month: number): string {
  const d = new Date(Date.UTC(year, month, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function dayIso(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function toIsoDate(d: Date): string {
  return new Date(d).toISOString().slice(0, 10);
}

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export const dynamic = "force-dynamic";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const [{ org }, params] = await Promise.all([
    requireMembership(),
    searchParams,
  ]);

  const { year, month } = parseMonthParam(params.month);
  const monthStart = new Date(Date.UTC(year, month, 1));
  const monthEnd = new Date(Date.UTC(year, month + 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const monthLabel = monthStart.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const prevMonth = monthParam(year, month - 1);
  const nextMonth = monthParam(year, month + 1);
  const todayIso = new Date().toISOString().slice(0, 10);

  const properties = await db.orm.public.Property.where({
    organizationId: org.id,
  })
    .orderBy((p) => p.createdAt.asc())
    .all();

  const propertyIds = properties.map((p) => p.id);
  const propNames = new Map(properties.map((p) => [p.id, p.name]));

  const [allStays, allBookings] = propertyIds.length
    ? await Promise.all([
        db.orm.public.Stay.where((s) => s.propertyId.in(propertyIds))
          .where((s) => s.status.eq("confirmed"))
          .all(),
        db.orm.public.Booking.where((b) => b.propertyId.in(propertyIds)).all(),
      ])
    : [[], []];

  const activeBookings = allBookings.filter((b) => b.status !== "cancelled");
  const monthStartIso = toIsoDate(monthStart);
  const monthEndIso = toIsoDate(monthEnd);

  const monthStays = allStays.filter(
    (s) => toIsoDate(s.checkIn) < monthEndIso && toIsoDate(s.checkOut) > monthStartIso
  );
  const monthBookings = activeBookings.filter(
    (b) => toIsoDate(b.checkIn) < monthEndIso && toIsoDate(b.checkOut) > monthStartIso
  );

  // Unified upcoming reservations (today onward) merging Direct Bookings + iCal Stays
  const upcoming = [
    ...activeBookings
      .filter((b) => toIsoDate(b.checkOut) >= todayIso)
      .map((b) => ({
        id: `booking-${b.id}`,
        kind: "direct" as const,
        status: b.status,
        propertyId: b.propertyId,
        guestName: b.name,
        guestEmail: b.email,
        guests: b.guests,
        totalAmount: b.totalAmount,
        doorCode: b.doorCode,
        checkIn: new Date(b.checkIn),
        checkOut: new Date(b.checkOut),
        channel: "direct",
      })),
    ...allStays
      .filter((s) => toIsoDate(s.checkOut) >= todayIso)
      .map((s) => ({
        id: `stay-${s.id}`,
        kind: "ical" as const,
        status: s.status,
        propertyId: s.propertyId,
        guestName: null as string | null,
        guestEmail: null as string | null,
        guests: null as number | null,
        totalAmount: null as number | null,
        doorCode: null as string | null,
        checkIn: new Date(s.checkIn),
        checkOut: new Date(s.checkOut),
        channel: s.channel,
      })),
  ].sort((a, b) => a.checkIn.getTime() - b.checkIn.getTime());

  const upcomingDirectCount = upcoming.filter((u) => u.kind === "direct").length;
  const upcomingIcalCount = upcoming.filter((u) => u.kind === "ical").length;

  function dayState(propertyId: string, iso: string) {
    const direct = monthBookings.find(
      (b) =>
        b.propertyId === propertyId &&
        toIsoDate(b.checkIn) <= iso &&
        toIsoDate(b.checkOut) > iso
    );
    if (direct) {
      return {
        type:
          direct.status === "confirmed"
            ? ("direct_confirmed" as const)
            : ("direct_pending" as const),
        title: `Direct (${direct.status.replace("_", " ")}): ${direct.name} (${toIsoDate(direct.checkIn)} → ${toIsoDate(direct.checkOut)})`,
      };
    }

    const stay = monthStays.find(
      (s) =>
        s.propertyId === propertyId &&
        toIsoDate(s.checkIn) <= iso &&
        toIsoDate(s.checkOut) > iso
    );
    if (stay) {
      return {
        type: "ical" as const,
        title: `${stay.channel.toUpperCase()} stay (${toIsoDate(stay.checkIn)} → ${toIsoDate(stay.checkOut)})`,
      };
    }

    return { type: "free" as const, title: "Available" };
  }

  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Calendar &amp; Occupancy
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {upcomingDirectCount} direct{" "}
            {upcomingDirectCount === 1 ? "booking" : "bookings"} ·{" "}
            {upcomingIcalCount} iCal {upcomingIcalCount === 1 ? "stay" : "stays"}{" "}
            upcoming
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/bookings"
            className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors"
          >
            Manage Direct Bookings
          </Link>
          <Link
            href="/gaps"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Fill Open Dates
          </Link>
        </div>
      </div>

      {properties.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-slate-500 mb-4">
            Add a property to see its calendar.
          </p>
          <Link
            href="/properties/new"
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            Add Property
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          {/* Month Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Link
                href={`/calendar?month=${prevMonth}`}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                ← Prev
              </Link>
              <Link
                href="/calendar"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Today
              </Link>
              <Link
                href={`/calendar?month=${nextMonth}`}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Next →
              </Link>
            </div>
            <h2 className="text-base font-bold text-slate-900">{monthLabel}</h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-emerald-500" /> Direct (Confirmed)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-amber-400" /> Direct (Pending)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-blue-500" /> iCal / OTA
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-slate-100 border border-slate-200" /> Open
              </span>
            </div>
          </div>

          {/* Day-by-Day Property Grid */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="sticky left-0 z-10 bg-white text-left py-2 pr-3 font-semibold text-slate-600 w-44">
                    Property
                  </th>
                  {days.map((d) => {
                    const iso = dayIso(year, month, d);
                    const isToday = iso === todayIso;
                    const dow = new Date(Date.UTC(year, month, d)).getUTCDay();
                    const isWeekend = dow === 5 || dow === 6;
                    return (
                      <th
                        key={d}
                        className={`py-2 px-0.5 text-center font-medium ${
                          isToday
                            ? "text-blue-700 font-bold"
                            : isWeekend
                              ? "text-slate-700"
                              : "text-slate-400"
                        }`}
                      >
                        {d}
                      </th>
                    );
                  })}
                  <th className="py-2 pl-3 text-right font-semibold text-slate-500 w-24">
                    Sync
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {properties.map((p) => (
                  <tr key={p.id}>
                    <td className="sticky left-0 z-10 bg-white py-3 pr-3">
                      <Link
                        href={`/properties/${p.id}`}
                        className="font-semibold text-slate-900 hover:text-blue-600 block truncate max-w-[160px]"
                      >
                        {p.name}
                      </Link>
                      <span className="text-[10px] text-slate-400">
                        {p.directBookingEnabled ? "Direct ON" : "Direct OFF"}
                        {p.icalUrl ? " · iCal" : ""}
                      </span>
                    </td>
                    {days.map((d) => {
                      const iso = dayIso(year, month, d);
                      const cell = dayState(p.id, iso);
                      const isToday = iso === todayIso;
                      const color =
                        cell.type === "direct_confirmed"
                          ? "bg-emerald-500"
                          : cell.type === "direct_pending"
                            ? "bg-amber-400"
                            : cell.type === "ical"
                              ? "bg-blue-500"
                              : "bg-slate-100";
                      return (
                        <td key={d} className="py-3 px-0.5">
                          <div
                            title={`${p.name} (${iso}): ${cell.title}`}
                            className={`h-7 w-full min-w-[18px] rounded-md ${color} ${
                              isToday ? "ring-2 ring-blue-600 ring-offset-1" : ""
                            }`}
                          />
                        </td>
                      );
                    })}
                    <td className="py-3 pl-3 text-right">
                      {p.icalUrl ? (
                        <form action={syncIcalAction}>
                          <input type="hidden" name="propertyId" value={p.id} />
                          <SubmitButton
                            pendingText="Syncing…"
                            loadingMessage="Syncing calendar…"
                            successMessage="Calendar synced."
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Sync iCal
                          </SubmitButton>
                        </form>
                      ) : (
                        <Link
                          href={`/properties/${p.id}`}
                          className="text-[11px] font-semibold text-blue-600 hover:underline"
                        >
                          Add iCal
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Unified Upcoming Reservations (Direct Bookings + iCal Stays) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Upcoming Reservations ({upcoming.length})
          </h2>
          <Link
            href="/bookings"
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            View all direct bookings →
          </Link>
        </div>

        {upcoming.length === 0 ? (
          <p className="text-sm text-slate-500">
            No upcoming direct bookings or iCal stays yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {upcoming.slice(0, 20).map((item) => (
              <div
                key={item.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  {item.kind === "direct" ? (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        item.status === "confirmed"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {item.status === "confirmed"
                        ? "Direct Confirmed"
                        : "Direct Pending"}
                    </span>
                  ) : (
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 capitalize">
                      {item.channel}
                    </span>
                  )}
                  <span className="font-semibold text-slate-900">
                    {propNames.get(item.propertyId) ?? "Property"}
                  </span>
                  {item.guestName && (
                    <span className="text-slate-600">
                      · {item.guestName}
                      {item.guests ? ` (${item.guests} guests)` : ""}
                    </span>
                  )}
                  {item.totalAmount !== null && (
                    <span className="font-semibold text-slate-900">
                      · {money.format(item.totalAmount / 100)}
                    </span>
                  )}
                  {item.doorCode && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
                      PIN {item.doorCode}
                    </span>
                  )}
                </div>
                <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                  {item.checkIn.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    timeZone: "UTC",
                  })}{" "}
                  →{" "}
                  {item.checkOut.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
