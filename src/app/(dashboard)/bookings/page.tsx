import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { cancelBookingAction, confirmBookingAction } from "./actions";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const STATUS_STYLE: Record<string, string> = {
  pending_deposit: "bg-amber-50 text-amber-700",
  confirmed: "bg-green-50 text-green-700",
  cancelled: "bg-zinc-100 text-zinc-500",
};

export default async function BookingsPage() {
  const { org } = await requireManager();

  const bookings = await db.orm.public.Booking.where({
    organizationId: org.id,
  })
    .orderBy((b) => b.createdAt.desc())
    .limit(100)
    .all();

  const properties = await db.orm.public.Property.where({
    organizationId: org.id,
  }).all();
  const names = new Map(properties.map((p) => [p.id, p.name]));

  const confirmed = bookings.filter((b) => b.status === "confirmed");
  const depositTotal = confirmed.reduce((sum, b) => sum + b.depositAmount, 0);
  const nights = confirmed.reduce(
    (sum, b) =>
      sum +
      Math.max(
        0,
        Math.round(
          (new Date(b.checkOut).getTime() - new Date(b.checkIn).getTime()) /
            86_400_000
        )
      ),
    0
  );

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-zinc-900">Direct bookings</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Deposits paid through your guest booking page
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: "Bookings", value: bookings.length },
          { label: "Confirmed nights", value: nights },
          { label: "Deposits taken", value: money.format(depositTotal / 100) },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-zinc-200 bg-white p-4 text-center"
          >
            <p className="text-2xl font-bold text-zinc-900">{s.value}</p>
            <p className="text-xs text-zinc-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-zinc-500">
            No direct bookings yet. Turn on direct booking on a property&apos;s
            Wi-Fi page, set a nightly rate, and add the booking link to your
            listing.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50">
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Guest</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Property</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Dates</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Money</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {bookings.map((b) => (
                <tr key={b.id} className="align-top hover:bg-zinc-50 transition-colors">
                  <td className="px-5 py-3">
                    <p className="font-medium text-zinc-900">{b.name}</p>
                    <p className="text-xs text-zinc-500">{b.email}</p>
                    {b.phone && (
                      <p className="text-xs text-zinc-400">{b.phone}</p>
                    )}
                  </td>
                  <td className="px-5 py-3 text-zinc-700">
                    {names.get(b.propertyId) ?? "—"}
                  </td>
                  <td className="px-5 py-3 text-zinc-700 whitespace-nowrap">
                    {new Date(b.checkIn).toLocaleDateString()} →{" "}
                    {new Date(b.checkOut).toLocaleDateString()}
                    <p className="text-xs text-zinc-400">{b.guests} guests</p>
                  </td>
                  <td className="px-5 py-3 text-zinc-700 whitespace-nowrap">
                    {money.format(b.totalAmount / 100)}
                    <p className="text-xs text-zinc-400">
                      deposit {money.format(b.depositAmount / 100)}
                    </p>
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                        STATUS_STYLE[b.status] ?? "bg-zinc-100 text-zinc-600"
                      }`}
                    >
                      {b.status.replace("_", " ")}
                    </span>
                    <div className="mt-2 flex gap-2">
                      {b.status !== "confirmed" && (
                        <form action={confirmBookingAction}>
                          <input type="hidden" name="bookingId" value={b.id} />
                          <button
                            type="submit"
                            className="text-xs font-medium text-green-700 hover:underline"
                          >
                            ✓ Confirm
                          </button>
                        </form>
                      )}
                      {b.status !== "cancelled" && (
                        <form action={cancelBookingAction}>
                          <input type="hidden" name="bookingId" value={b.id} />
                          <button
                            type="submit"
                            className="text-xs font-medium text-zinc-500 hover:underline"
                          >
                            Cancel
                          </button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
