import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";
import Link from "next/link";
import { syncIcalAction } from "@/app/(dashboard)/properties/[id]/actions";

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

export default async function CalendarPage() {
  const { org } = await requireMembership();

  const properties = await db.orm.public.Property.where({
    organizationId: org.id,
  })
    .orderBy((p) => p.createdAt.asc())
    .all();

  const propertyIds = properties.map((p) => p.id);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const horizonEnd = addDays(today, 60);

  const stays = propertyIds.length
    ? await db.orm.public.Stay.where((s) => s.propertyId.in(propertyIds))
        .where((s) => s.status.eq("confirmed"))
        .where((s) => s.checkOut.gte(today))
        .where((s) => s.checkIn.lte(horizonEnd))
        .all()
    : [];

  // 8 weeks starting this Monday.
  const weekStart = startOfWeek(today);
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(weekStart, i * 7);
    return {
      start,
      end: addDays(start, 7),
      label: new Date(start).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
    };
  });

  function weekState(propertyId: string, start: Date, end: Date) {
    let nights = 0;
    for (const stay of stays) {
      if (stay.propertyId !== propertyId) continue;
      const from = Math.max(start.getTime(), new Date(stay.checkIn).getTime());
      const to = Math.min(end.getTime(), new Date(stay.checkOut).getTime());
      if (to > from) nights += (to - from) / (1000 * 60 * 60 * 24);
    }
    if (nights <= 0) return "free";
    return nights >= 6.5 ? "booked" : "partial";
  }

  const bookedCount = stays.length;

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Occupancy</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Next 8 weeks · {bookedCount} stay{bookedCount === 1 ? "" : "s"} from
            iCal
          </p>
        </div>
        <Link
          href="/wifi"
          className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
        >
          Wi-Fi capture
        </Link>
      </div>

      {properties.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-zinc-500 mb-4">
            Add a property to see its calendar.
          </p>
          <Link
            href="/properties/new"
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            Add Property
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr>
                <th className="text-left px-3 py-2 font-medium text-zinc-600">
                  Property
                </th>
                {weeks.map((w) => (
                  <th
                    key={w.label}
                    className="px-1 py-2 text-center text-xs font-medium text-zinc-400"
                  >
                    {w.label}
                  </th>
                ))}
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {properties.map((p) => (
                <tr key={p.id}>
                  <td className="px-3 py-3">
                    <Link
                      href={`/properties/${p.id}`}
                      className="font-medium text-zinc-900 hover:underline"
                    >
                      {p.name}
                    </Link>
                    {!p.icalUrl && (
                      <p className="text-xs text-amber-600 mt-0.5">No iCal URL</p>
                    )}
                  </td>
                  {weeks.map((w) => {
                    const state = weekState(p.id, w.start, w.end);
                    return (
                      <td key={w.label} className="px-1 py-3">
                        <div
                          title={`${p.name}: ${state} ${w.label}`}
                          className={`mx-auto h-7 w-full max-w-14 rounded ${
                            state === "booked"
                              ? "bg-blue-500"
                              : state === "partial"
                                ? "bg-blue-200"
                                : "bg-zinc-100"
                          }`}
                        />
                      </td>
                    );
                  })}
                  <td className="px-2 py-3 text-right">
                    {p.icalUrl ? (
                      <form action={syncIcalAction}>
                        <input type="hidden" name="propertyId" value={p.id} />
                        <button
                          type="submit"
                          className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                        >
                          Sync now
                        </button>
                      </form>
                    ) : (
                      <Link
                        href={`/properties/${p.id}`}
                        className="text-xs font-medium text-blue-600 hover:underline"
                      >
                        Add iCal
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex items-center gap-4 mt-4 text-xs text-zinc-500">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-5 rounded bg-blue-500" /> Booked
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-5 rounded bg-blue-200" /> Partly booked
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-5 rounded bg-zinc-100" /> Free
            </span>
          </div>
        </div>
      )}

      {stays.length > 0 && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 mt-6">
          <h2 className="font-semibold text-zinc-900 mb-3">Upcoming stays</h2>
          <div className="divide-y divide-zinc-100">
            {stays
              .slice()
              .sort(
                (a, b) =>
                  new Date(a.checkIn).getTime() - new Date(b.checkIn).getTime()
              )
              .slice(0, 8)
              .map((s) => (
                <div
                  key={s.id}
                  className="py-2.5 flex items-center justify-between text-sm"
                >
                  <span className="text-zinc-700">
                    {properties.find((p) => p.id === s.propertyId)?.name ?? "—"}
                    <span className="text-zinc-400 capitalize ml-2">
                      {s.channel}
                    </span>
                  </span>
                  <span className="text-zinc-500 whitespace-nowrap">
                    {new Date(s.checkIn).toLocaleDateString()} →{" "}
                    {new Date(s.checkOut).toLocaleDateString()}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
