import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  addSeasonalRateAction,
  deleteSeasonalRateAction,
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

  const [stays, wifiPage, seasonalRates] = await Promise.all([
    db.orm.public.Stay.where({ propertyId: property.id })
      .orderBy((s) => s.checkIn.desc())
      .limit(10)
      .all(),
    db.orm.public.WifiPage.where({ propertyId: property.id }).first(),
    db.orm.public.SeasonalRate.where({ propertyId: property.id })
      .orderBy((r) => r.startDate.asc())
      .all(),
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Weekday nightly rate ($)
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
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Weekend rate Fri/Sat ($)
              </label>
              <input
                name="weekendNightlyRate"
                type="number"
                min={0}
                step={1}
                defaultValue={
                  property.weekendNightlyRate
                    ? String(property.weekendNightlyRate / 100)
                    : ""
                }
                placeholder="280"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Cleaning fee ($)
              </label>
              <input
                name="cleaningFee"
                type="number"
                min={0}
                step={1}
                defaultValue={
                  property.cleaningFee ? String(property.cleaningFee / 100) : "0"
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Tax rate (%)
              </label>
              <input
                name="taxRatePercent"
                type="number"
                min={0}
                max={35}
                defaultValue={property.taxRatePercent}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Min nights
              </label>
              <input
                name="minNights"
                type="number"
                min={1}
                max={30}
                defaultValue={property.minNights}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Security deposit hold ($)
              </label>
              <input
                name="securityDepositAmount"
                type="number"
                min={0}
                step={1}
                defaultValue={
                  property.securityDepositAmount
                    ? String(property.securityDepositAmount / 100)
                    : "0"
                }
                placeholder="300"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Smart lock provider
              </label>
              <select
                name="smartLockProvider"
                defaultValue={property.smartLockProvider ?? "manual"}
                className={inputClass}
              >
                <option value="manual">Auto-generate PIN (manual entry)</option>
                <option value="seam">Seam API (August / Yale / Schlage)</option>
                <option value="none">Disabled</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Smart lock Device ID (Seam only)
            </label>
            <input
              name="smartLockDeviceId"
              defaultValue={property.smartLockDeviceId ?? ""}
              placeholder="seam_device_id..."
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Rental agreement text (e-signed on direct booking)
            </label>
            <textarea
              name="rentalAgreementText"
              rows={3}
              defaultValue={property.rentalAgreementText ?? ""}
              placeholder="No smoking, quiet hours after 10 PM, max occupancy applies..."
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Default turnover checklist (one item per line, auto-added on iCal checkouts)
            </label>
            <textarea
              name="turnoverChecklist"
              rows={3}
              defaultValue={property.turnoverChecklist ?? ""}
              placeholder={"Strip beds & start laundry\nSanitize kitchen & bath\nRestock coffee & towels"}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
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
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Airbnb / VRBO iCal Import URL
            </label>
            <input
              name="icalUrl"
              type="url"
              defaultValue={property.icalUrl ?? ""}
              placeholder="https://www.airbnb.com/calendar/ical/..."
              className={inputClass}
            />
            <p className="mt-1.5 text-xs text-slate-500 break-all">
              Outbound iCal export (paste into Airbnb/VRBO to block direct bookings):{" "}
              <span className="font-mono text-slate-800">
                /api/ical/{property.slug}.ics
              </span>
            </p>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            Save property
          </button>
        </form>
        <p className="mt-3 text-xs text-slate-400 break-all">
          Guest page: /w/{property.slug}
          {wifiPage ? "" : " · guest page not created yet"}
        </p>

        {/* Seasonal Rate Overrides */}
        <div className="mt-6 border-t border-slate-100 pt-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">
            Seasonal Rate Overrides ({seasonalRates.length})
          </h3>
          <form
            action={addSeasonalRateAction}
            className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-3"
          >
            <input type="hidden" name="propertyId" value={property.id} />
            <input name="label" required placeholder="Peak Summer" className={inputClass} />
            <input name="startDate" type="date" required className={inputClass} />
            <input name="endDate" type="date" required className={inputClass} />
            <input name="nightlyRate" type="number" min={1} required placeholder="Rate ($)" className={inputClass} />
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Add rate
            </button>
          </form>
          {seasonalRates.length > 0 && (
            <ul className="divide-y divide-slate-100 text-xs">
              {seasonalRates.map((r) => (
                <li key={r.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-700">
                    <strong>{r.label}</strong>: {new Date(r.startDate).toLocaleDateString()} –{" "}
                    {new Date(r.endDate).toLocaleDateString()} ·{" "}
                    <strong>${(r.nightlyRate / 100).toFixed(0)}/night</strong>
                  </span>
                  <form action={deleteSeasonalRateAction}>
                    <input type="hidden" name="propertyId" value={property.id} />
                    <input type="hidden" name="rateId" value={r.id} />
                    <button type="submit" className="text-slate-400 hover:text-red-600">
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>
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
