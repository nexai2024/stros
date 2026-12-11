import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  syncIcalAction,
  updatePropertyAction,
  togglePropertyActiveAction,
} from "./actions";

const inputClass =
  "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

export default async function PropertyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { org } = await requireMembership();

  const property = await db.orm.public.Property.where({
    id,
    organizationId: org.id,
  }).first();

  if (!property) notFound();

  const [stays, wifiPage] = await Promise.all([
    db.orm.public.Stay.where({ propertyId: property.id })
      .orderBy((s) => s.checkIn.desc())
      .limit(10)
      .all(),
    db.orm.public.WifiPage.where({ propertyId: property.id }).first(),
  ]);

  const wifiCaptureUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/w/${property.slug}`;

  return (
    <div className="max-w-3xl">
      <div className="flex items-start justify-between mb-6 gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-zinc-900">{property.name}</h1>
            {!property.isActive && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                Guest page paused
              </span>
            )}
          </div>
          {property.address && (
            <p className="text-sm text-zinc-500 mt-0.5">{property.address}</p>
          )}
        </div>
        <Link
          href="/properties"
          className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
        >
          ← All properties
        </Link>
      </div>

      {/* Wi-Fi Capture Card */}
      <div className="rounded-2xl border border-blue-100 bg-blue-50 p-5 mb-6">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-lg">📶</span>
          <h2 className="font-semibold text-zinc-900">Wi-Fi Capture Page</h2>
        </div>
        <p className="text-sm text-zinc-600 mb-3">
          Share this URL or print the QR code. Guests scan → enter email → see
          the password.
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          <code className="rounded bg-white border border-blue-200 px-3 py-1.5 text-sm text-blue-700 font-mono">
            {wifiCaptureUrl}
          </code>
          <Link
            href={`/wifi/${property.id}`}
            className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            Manage & Get QR
          </Link>
        </div>
        <form action={togglePropertyActiveAction} className="mt-3">
          <input type="hidden" name="propertyId" value={property.id} />
          <input type="hidden" name="active" value={property.isActive ? "false" : "true"} />
          <button
            type="submit"
            className={`text-xs font-medium underline ${
              property.isActive ? "text-amber-700" : "text-green-700"
            }`}
          >
            {property.isActive
              ? "Pause guest page (guests see a 404)"
              : "Turn guest page back on"}
          </button>
        </form>
      </div>

      {/* iCal Sync */}
      {property.icalUrl && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-zinc-900">Calendar Sync</h2>
              <p className="text-sm text-zinc-500 mt-0.5">
                Last synced:{" "}
                {property.lastIcalSync
                  ? new Date(property.lastIcalSync).toLocaleString()
                  : "Never"}
              </p>
            </div>
            <form action={syncIcalAction}>
              <input type="hidden" name="propertyId" value={property.id} />
              <button
                type="submit"
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
              >
                Sync Now
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit property */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 mb-6">
        <h2 className="font-semibold text-zinc-900 mb-4">Property settings</h2>
        <form action={updatePropertyAction} className="space-y-4">
          <input type="hidden" name="propertyId" value={property.id} />

          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1">
              Property name *
            </label>
            <input name="name" required defaultValue={property.name} className={inputClass} />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1">
              Address
            </label>
            <input name="address" defaultValue={property.address ?? ""} className={inputClass} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Check-in time
              </label>
              <input
                name="checkInTime"
                type="time"
                defaultValue={property.checkInTime}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Check-out time
              </label>
              <input
                name="checkOutTime"
                type="time"
                defaultValue={property.checkOutTime}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1">
              Market type
            </label>
            <select name="marketType" defaultValue={property.marketType} className={inputClass}>
              <option value="drive_to">Drive-to vacation (cabin, coastal, lake, ski)</option>
              <option value="urban">Urban / one-off city stays</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Wi-Fi network (SSID)
              </label>
              <input name="wifiSsid" defaultValue={property.wifiSsid ?? ""} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Wi-Fi password
              </label>
              <input
                name="wifiPassword"
                defaultValue={property.wifiPassword ?? ""}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1">
              Nightly rate (USD)
            </label>
            <input
              name="nightlyRate"
              type="number"
              min={0}
              step={1}
              defaultValue={
                property.nightlyRate ? String(property.nightlyRate / 100) : ""
              }
              placeholder="220"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-zinc-400">
              Used for the guest lifetime-value estimate in Repeat Requests and
              for direct booking totals.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1">
              Direct booking URL
            </label>
            <input
              name="directBookingUrl"
              type="url"
              defaultValue={property.directBookingUrl ?? ""}
              placeholder="https://yoursite.com/book"
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1">
              Airbnb / VRBO iCal URL
            </label>
            <input
              name="icalUrl"
              type="url"
              defaultValue={property.icalUrl ?? ""}
              placeholder="https://www.airbnb.com/calendar/ical/..."
              className={inputClass}
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            Save property
          </button>
        </form>
        <p className="mt-3 text-xs text-zinc-400 break-all">
          Guest page: /w/{property.slug}
          {wifiPage ? "" : " · guest page not created yet"}
        </p>
      </div>

      {/* Recent Stays */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="font-semibold text-zinc-900 mb-4">Recent Stays</h2>
        {stays.length === 0 ? (
          <p className="text-sm text-zinc-400">
            No stays yet.{" "}
            {property.icalUrl
              ? "Sync your calendar above to import reservations."
              : "Add an iCal URL in settings to auto-import from Airbnb/VRBO."}
          </p>
        ) : (
          <div className="divide-y divide-zinc-100">
            {stays.map((s) => (
              <div key={s.id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <span className="font-medium text-zinc-900">
                    {new Date(s.checkIn).toLocaleDateString()} →{" "}
                    {new Date(s.checkOut).toLocaleDateString()}
                  </span>
                  <span className="ml-2 text-zinc-400 capitalize">{s.channel}</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    s.status === "confirmed"
                      ? "bg-green-50 text-green-700"
                      : "bg-zinc-100 text-zinc-500"
                  }`}
                >
                  {s.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
