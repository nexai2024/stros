import Link from "next/link";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { nightsBetween } from "@/lib/occupancy";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** The typical fee an OTA takes on a stay. Used for the "fees saved" estimate. */
const OTA_FEE_RATE = 0.15;

function startOfUtcMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function addMonths(date: Date, months: number): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1)
  );
}

export default async function StatementPage() {
  const { org } = await requireManager();

  const now = new Date();
  const since = addMonths(startOfUtcMonth(now), -12);

  const [properties, stays, bookings] = await Promise.all([
    db.orm.public.Property.where({ organizationId: org.id })
      .orderBy((p) => p.createdAt.asc())
      .all(),
    db.orm.public.Stay.where({ organizationId: org.id, status: "confirmed" }).all(),
    db.orm.public.Booking.where({ organizationId: org.id }).all(),
  ]);

  // Only the last 12 months count, and cancelled bookings never count.
  const staysInWindow = stays.filter((s) => new Date(s.checkIn) >= since);
  const liveBookings = bookings.filter((b) => b.status !== "cancelled");
  const bookingsInWindow = liveBookings.filter(
    (b) => new Date(b.checkIn) >= since
  );

  // A repeat guest has more than one stay or booking in the workspace.
  const guestStays = new Map<string, number>();
  for (const s of stays) {
    if (!s.guestId) continue;
    guestStays.set(s.guestId, (guestStays.get(s.guestId) ?? 0) + 1);
  }
  for (const b of liveBookings) {
    if (!b.guestId) continue;
    guestStays.set(b.guestId, (guestStays.get(b.guestId) ?? 0) + 1);
  }
  const isRepeat = (guestId: string | null) =>
    Boolean(guestId && (guestStays.get(guestId) ?? 0) > 1);

  const rows = properties.map((property) => {
    const propertyStays = staysInWindow.filter((s) => s.propertyId === property.id);
    const propertyBookings = bookingsInWindow.filter(
      (b) => b.propertyId === property.id
    );

    let nights = 0;
    let repeatNights = 0;

    for (const s of propertyStays) {
      const n = nightsBetween(new Date(s.checkIn), new Date(s.checkOut));
      nights += n;
      if (isRepeat(s.guestId)) repeatNights += n;
    }
    for (const b of propertyBookings) {
      const n = nightsBetween(new Date(b.checkIn), new Date(b.checkOut));
      nights += n;
      if (isRepeat(b.guestId)) repeatNights += n;
    }

    const directRevenue = propertyBookings
      .filter((b) => b.status === "confirmed")
      .reduce((sum, b) => sum + b.totalAmount, 0);

    const nightlyRate = property.nightlyRate ?? 0;
    const feesSaved = Math.round(repeatNights * nightlyRate * OTA_FEE_RATE);

    return {
      id: property.id,
      name: property.name,
      nightlyRate,
      nights,
      repeatNights,
      repeatShare: nights > 0 ? Math.round((repeatNights / nights) * 100) : 0,
      directRevenue,
      feesSaved,
      bookings: propertyBookings.length,
    };
  });

  const totals = rows.reduce(
    (acc, r) => ({
      nights: acc.nights + r.nights,
      repeatNights: acc.repeatNights + r.repeatNights,
      directRevenue: acc.directRevenue + r.directRevenue,
      feesSaved: acc.feesSaved + r.feesSaved,
    }),
    { nights: 0, repeatNights: 0, directRevenue: 0, feesSaved: 0 }
  );

  const missingRate = rows.filter((r) => r.repeatNights > 0 && r.nightlyRate === 0);

  return (
    <div className="max-w-4xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Owner statement</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Nights, repeat stays and the OTA fees you kept. Last 12 months.
          </p>
        </div>
        <a
          href="/statement/tax-export"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Download tax CSV
        </a>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {[
          {
            label: "Nights booked",
            value: String(totals.nights),
            note: "Stays and direct bookings",
          },
          {
            label: "Repeat nights",
            value: String(totals.repeatNights),
            note:
              totals.nights > 0
                ? `${Math.round((totals.repeatNights / totals.nights) * 100)}% of all nights`
                : "No nights booked yet",
          },
          {
            label: "OTA fees saved",
            value: money.format(totals.feesSaved / 100),
            note: "Repeat nights × nightly rate × 15%",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {card.label}
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              {card.value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{card.note}</p>
          </div>
        ))}
      </div>

      {properties.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-slate-500">
            Add a property first. Nights and repeat stays show here after your
            first booking.
          </p>
          <Link
            href="/properties/new"
            className="mt-4 inline-block rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Add a property
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto shadow-xs">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-slate-600">
                <th className="text-left px-5 py-3 font-medium">Property</th>
                <th className="text-right px-4 py-3 font-medium">Nights</th>
                <th className="text-right px-4 py-3 font-medium">Repeat nights</th>
                <th className="text-right px-4 py-3 font-medium">Direct revenue</th>
                <th className="text-right px-5 py-3 font-medium">Fees saved</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3">
                    <Link
                      href={`/properties/${row.id}`}
                      className="font-semibold text-slate-900 hover:text-blue-600"
                    >
                      {row.name}
                    </Link>
                    <p className="text-xs text-slate-400">
                      {row.bookings} booking{row.bookings === 1 ? "" : "s"} ·{" "}
                      {row.nightlyRate > 0
                        ? `${money.format(row.nightlyRate / 100)} / night`
                        : "No nightly rate"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right text-slate-800">{row.nights}</td>
                  <td className="px-4 py-3 text-right text-slate-800">
                    {row.repeatNights}
                    {row.nights > 0 && (
                      <span className="ml-1 text-xs text-slate-400">
                        ({row.repeatShare}%)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-800">
                    {money.format(row.directRevenue / 100)}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold text-emerald-700">
                    {money.format(row.feesSaved / 100)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-900">
                <td className="px-5 py-3">All properties</td>
                <td className="px-4 py-3 text-right">{totals.nights}</td>
                <td className="px-4 py-3 text-right">{totals.repeatNights}</td>
                <td className="px-4 py-3 text-right">
                  {money.format(totals.directRevenue / 100)}
                </td>
                <td className="px-5 py-3 text-right">
                  {money.format(totals.feesSaved / 100)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {missingRate.length > 0 && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Set a nightly rate on {missingRate.map((r) => r.name).join(", ")} to see
          the fee saving. Open the property and add the rate.
        </p>
      )}

      <p className="mt-4 text-xs text-slate-500 leading-relaxed">
        The fee saving uses a 15% OTA fee on repeat nights. It is an estimate,
        not an invoice. Repeat nights are nights from guests with more than one
        stay or booking in {org.name}.
      </p>

      <p className="mt-4 text-xs text-slate-500 leading-relaxed">
        The tax CSV lists confirmed direct bookings with tax, grouped by stay
        month (check-in) and property. Tax uses each property&apos;s current tax
        rate. Add <code>?year=2026</code> to the link to export one year.
      </p>
    </div>
  );
}
