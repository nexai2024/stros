import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  addSeasonalRateAction,
  deleteSeasonalRateAction,
  syncIcalAction,
  toggleDirectBookingAction,
  updateDirectBookingPageAction,
  updatePropertyAction,
  togglePropertyActiveAction,
} from "./actions";
import { CopyButton } from "@/components/copy-button";
import { SubmitButton } from "@/components/submit-button";
import { resolveOrgGuestBaseUrl } from "@/lib/guest-url";

const inputClass =
  "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

export default async function PropertyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { id } = await params;
  const { saved } = await searchParams;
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

  const baseOrigin = await resolveOrgGuestBaseUrl(org);
  const wifiCaptureUrl = `${baseOrigin}/w/${property.slug}`;
  const bookingPageUrl = `${baseOrigin}/book/${property.slug}`;
  const directBookingOn =
    property.directBookingEnabled || Boolean(wifiPage?.directBookingEnabled);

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
          <SubmitButton
            pendingText="Updating…"
            loadingMessage="Updating guest page…"
            successMessage="Guest page updated."
            className={`text-xs font-medium underline ${
              property.isActive ? "text-amber-700" : "text-green-700"
            }`}
          >
            {property.isActive
              ? "Pause guest page (guests see a 404)"
              : "Turn guest page back on"}
          </SubmitButton>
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
              <SubmitButton
                pendingText="Syncing…"
                loadingMessage="Syncing calendar…"
                successMessage="Calendar synced."
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
              >
                Sync Now
              </SubmitButton>
            </form>
          </div>
        </div>
      )}

      {/* Direct Booking Page — Per-Property ON/OFF & Storefront Settings */}
      <div
        id="storefront"
        className="mb-6 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold text-slate-900">
                Direct Booking Page
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  directBookingOn
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {directBookingOn ? "ON" : "OFF"}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Dedicated direct-booking storefront for {property.name} with live
              availability, dynamic pricing, and Stripe deposit checkout.
            </p>
          </div>

          <form action={toggleDirectBookingAction}>
            <input type="hidden" name="propertyId" value={property.id} />
            <input
              type="hidden"
              name="enabled"
              value={directBookingOn ? "false" : "true"}
            />
            <SubmitButton
              pendingText="Updating…"
              loadingMessage="Updating booking page…"
              successMessage="Booking page updated."
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                directBookingOn
                  ? "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-red-50 hover:border-red-200 hover:text-red-700"
                  : "bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs"
              }`}
            >
              {directBookingOn ? "Turn OFF booking page" : "Turn ON booking page"}
            </SubmitButton>
          </form>
        </div>

        {saved === "storefront" && (
          <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            Storefront details saved. Open the booking page to see them.
          </p>
        )}

        {directBookingOn && !property.nightlyRate && (
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
            Set a weekday nightly rate below so guests can book instantly on your
            direct booking page.
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a
            href={`/book/${property.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            Open Booking Page ↗
          </a>
          <CopyButton
            text={bookingPageUrl}
            label="Copy booking URL"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          />
          <span className="text-xs font-mono text-slate-500 break-all">
            /book/{property.slug}
          </span>
        </div>

        <form
          action={updateDirectBookingPageAction}
          className="mt-5 pt-5 border-t border-slate-100 space-y-3"
        >
          <input type="hidden" name="propertyId" value={property.id} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Storefront headline
              </label>
              <input
                name="bookingHeadline"
                defaultValue={property.bookingHeadline ?? ""}
                placeholder={`Book ${property.name} Direct & Save`}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Cover photo URL
              </label>
              <input
                name="coverImageUrl"
                type="text"
                defaultValue={property.coverImageUrl ?? ""}
                placeholder="https://images.unsplash.com/... or /images/cover.jpg"
                className={inputClass}
              />
              <p className="mt-1 text-xs text-slate-400">
                Full link, or a link without https://. Leave empty to remove the
                photo.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Property description
            </label>
            <textarea
              name="bookingDescription"
              rows={3}
              defaultValue={property.bookingDescription ?? ""}
              placeholder="Describe the space, views, neighborhood, and why guests love staying here..."
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Bedrooms
              </label>
              <input
                name="bedrooms"
                type="number"
                min={0}
                max={20}
                defaultValue={property.bedrooms}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Bathrooms
              </label>
              <input
                name="bathrooms"
                type="number"
                min={1}
                max={20}
                defaultValue={property.bathrooms}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Max guests
              </label>
              <input
                name="maxGuests"
                type="number"
                min={1}
                max={30}
                defaultValue={property.maxGuests}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Deposit (%)
              </label>
              <input
                name="depositPercent"
                type="number"
                min={5}
                max={100}
                defaultValue={property.depositPercent}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Amenities (comma-separated)
            </label>
            <input
              name="amenities"
              defaultValue={(property.amenities ?? []).join(", ")}
              placeholder="Fast Wi-Fi, Hot Tub, Fire Pit, Lake Access, EV Charger"
              className={inputClass}
            />
          </div>

          <SubmitButton
            pendingText="Saving…"
            loadingMessage="Saving storefront details…"
            successMessage="Storefront details saved."
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            Save booking page details
          </SubmitButton>
        </form>
      </div>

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

          <SubmitButton
            pendingText="Saving property…"
            loadingMessage="Saving property…"
            successMessage="Property saved."
            className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            Save property
          </SubmitButton>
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
            <SubmitButton
              pendingText="Adding…"
              loadingMessage="Adding seasonal rate…"
              successMessage="Seasonal rate added."
              className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Add rate
            </SubmitButton>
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
                    <SubmitButton
                      pendingText="Removing…"
                      loadingMessage="Removing seasonal rate…"
                      successMessage="Seasonal rate removed."
                      className="text-slate-400 hover:text-red-600"
                    >
                      Remove
                    </SubmitButton>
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
