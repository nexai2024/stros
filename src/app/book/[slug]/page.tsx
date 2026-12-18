import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/prisma/db";
import { stripeConfigured } from "@/lib/stripe";
import { DirectBookingForm } from "@/components/direct-booking-form";

const ERROR_TEXT: Record<string, string> = {
  contact: "Add your name and a valid email.",
  dates: "Pick both check-in and check-out dates.",
  past: "Pick a check-in date from today onward.",
  range: "Check-out must be after check-in.",
  min_nights: "Your stay is shorter than the minimum night requirement.",
  guests: "Please select a valid number of guests.",
  taken: "Those dates were just booked. Pick other dates or join the waitlist.",
  agreement: "Please review and e-sign the rental agreement before booking.",
  closed: "Direct booking is currently turned off for this property.",
  no_rate: "Nightly pricing is not set for this property yet. Please request dates from the host.",
  unavailable: "This property is not available.",
  cancelled: "Payment was cancelled. No charge was made.",
};

export const dynamic = "force-dynamic";

export default async function PropertyDirectBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    error?: string;
    paid?: string;
    manual?: string;
    waitlisted?: string;
    hold?: string;
    checkIn?: string;
    checkOut?: string;
    promo?: string;
  }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);

  const property = await db.orm.public.Property.where({ slug }).first();
  if (!property) notFound();

  const [org, wifiPage, stays, bookings, seasonalRates] = await Promise.all([
    db.orm.public.Organization.where({ id: property.organizationId }).first(),
    db.orm.public.WifiPage.where({ propertyId: property.id }).first(),
    db.orm.public.Stay.where({ propertyId: property.id, status: "confirmed" }).all(),
    db.orm.public.Booking.where({ propertyId: property.id }).all(),
    db.orm.public.SeasonalRate.where({ propertyId: property.id }).all(),
  ]);

  const brandColor = wifiPage?.brandColor ?? "#2563eb";
  const isTurnedOn =
    property.isActive &&
    (property.directBookingEnabled || Boolean(wifiPage?.directBookingEnabled));
  const hasRate = Boolean(property.nightlyRate && property.nightlyRate > 0);

  if (!isTurnedOn || !hasRate) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100/80 text-slate-900 flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-900/5">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            {!isTurnedOn
              ? "Direct booking is currently turned off"
              : "Direct booking pricing is not set yet"}
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            {!isTurnedOn
              ? `${property.name} is not accepting instant direct bookings right now. You can still send a stay inquiry directly to the host.`
              : `Direct booking is enabled for ${property.name}, but a nightly rate has not been configured yet. You can still request your dates directly from the host.`}
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href={`/w/${property.slug}/repeat-stay`}
              className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm"
              style={{ backgroundColor: brandColor }}
            >
              Request dates from host
            </Link>
            <Link
              href={`/w/${property.slug}`}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Back to property portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const busyRanges = [
    ...stays.map((s) => ({
      start: new Date(s.checkIn).toISOString().slice(0, 10),
      end: new Date(s.checkOut).toISOString().slice(0, 10),
    })),
    ...bookings
      .filter((b) => b.status !== "cancelled")
      .map((b) => ({
        start: new Date(b.checkIn).toISOString().slice(0, 10),
        end: new Date(b.checkOut).toISOString().slice(0, 10),
      })),
  ];

  const depositPercent = property.depositPercent || wifiPage?.depositPercent || 20;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="flex h-7 w-7 flex-none items-center justify-center rounded-lg text-xs font-bold text-white"
              style={{ backgroundColor: brandColor }}
            >
              {property.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="text-sm font-bold text-slate-900 truncate">
              {org?.name ?? property.name}
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
            <Link href={`/w/${property.slug}/guide`} className="hover:text-slate-900">
              Guest Guide
            </Link>
            <Link href={`/w/${property.slug}`} className="hover:text-slate-900">
              Wi-Fi Portal
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Status Banners */}
        {query.paid === "1" && (
          <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-900">
            Deposit received! Your direct stay at {property.name} is confirmed.
            Check your email for check-in instructions and your personal door
            code.
          </div>
        )}
        {query.paid === "balance" && (
          <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-900">
            Remaining balance paid — you are all set for check-in!
          </div>
        )}
        {query.hold === "1" && (
          <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-900">
            Refundable security deposit hold authorized.
          </div>
        )}
        {query.waitlisted === "1" && (
          <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 text-sm font-medium text-blue-900">
            You&apos;re on the waitlist! We&apos;ll email you the moment those
            dates become available.
          </div>
        )}
        {query.manual === "1" && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-medium text-amber-900">
            Your reservation request is saved. The host will email your deposit
            link shortly.
          </div>
        )}
        {query.error && ERROR_TEXT[query.error] && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700">
            {ERROR_TEXT[query.error]}
          </div>
        )}

        {/* Hero Cover */}
        <div className="mb-8 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
          {property.coverImageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={property.coverImageUrl}
              alt={property.name}
              className="h-64 sm:h-80 w-full object-cover"
            />
          ) : (
            <div
              className="h-44 sm:h-56 w-full flex items-end p-6 sm:p-8 text-white"
              style={{
                background: `linear-gradient(135deg, ${brandColor}, #1e293b)`,
              }}
            >
              <div>
                <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
                  Book Direct · Zero Platform Fees
                </span>
                <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">
                  {property.bookingHeadline || property.name}
                </h1>
              </div>
            </div>
          )}
          {property.coverImageUrl && (
            <div className="p-6 sm:p-8">
              <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                Book Direct · Zero Platform Fees
              </span>
              <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
                {property.bookingHeadline || property.name}
              </h1>
            </div>
          )}
        </div>

        {/* Main 2-column Storefront */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Property Details */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center gap-3 text-sm font-medium text-slate-700 pb-4 border-b border-slate-100">
                <span>{property.maxGuests} guests</span>
                <span className="text-slate-300">·</span>
                <span>
                  {property.bedrooms} bedroom{property.bedrooms === 1 ? "" : "s"}
                </span>
                <span className="text-slate-300">·</span>
                <span>
                  {property.bathrooms} bath{property.bathrooms === 1 ? "" : "s"}
                </span>
                <span className="text-slate-300">·</span>
                <span>
                  Check-in {property.checkInTime} / Out {property.checkOutTime}
                </span>
              </div>

              {property.address && (
                <p className="mt-4 text-xs font-medium text-slate-500">
                  Location: {property.address}
                </p>
              )}

              <p className="mt-4 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {property.bookingDescription ||
                  `Welcome to ${property.name}! Book directly with the host to skip Airbnb & VRBO service fees and enjoy personalized hospitality.`}
              </p>
            </div>

            {(property.amenities ?? []).length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="text-base font-semibold text-slate-900 mb-3">
                  Amenities &amp; Highlights
                </h2>
                <div className="flex flex-wrap gap-2">
                  {(property.amenities ?? []).map((a) => (
                    <span
                      key={a}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
                    >
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {wifiPage?.houseRules && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="text-base font-semibold text-slate-900 mb-2">
                  House Rules
                </h2>
                <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed">
                  {wifiPage.houseRules}
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-5 text-sm text-slate-700">
              <p className="font-semibold text-slate-900 mb-1">
                Why book direct?
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Save 14–16% compared to third-party booking sites, communicate
                directly with the owner, and lock in your dates with a{" "}
                {depositPercent}% deposit.
              </p>
            </div>
          </div>

          {/* Right: Sticky Interactive Booking Calculator */}
          <div className="lg:col-span-5 lg:sticky lg:top-20">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-900/5">
              <DirectBookingForm
                slug={property.slug}
                returnBase={`/book/${property.slug}`}
                brandColor={brandColor}
                nightlyRate={property.nightlyRate ?? 0}
                weekendNightlyRate={property.weekendNightlyRate}
                cleaningFee={property.cleaningFee}
                taxRatePercent={property.taxRatePercent}
                minNights={property.minNights}
                maxGuests={property.maxGuests}
                depositPercent={depositPercent}
                securityDepositAmount={property.securityDepositAmount}
                rentalAgreementText={property.rentalAgreementText}
                stripeReady={stripeConfigured()}
                busyRanges={busyRanges}
                seasonalRates={seasonalRates.map((r) => ({
                  label: r.label,
                  startDate: new Date(r.startDate).toISOString().slice(0, 10),
                  endDate: new Date(r.endDate).toISOString().slice(0, 10),
                  nightlyRate: r.nightlyRate,
                  minNights: r.minNights,
                }))}
                initialCheckIn={query.checkIn}
                initialCheckOut={query.checkOut}
                initialPromo={query.promo}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
