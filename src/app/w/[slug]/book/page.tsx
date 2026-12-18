import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { stripeConfigured } from "@/lib/stripe";
import { BrandMark } from "@/components/brand";
import { guestBrandColor } from "@/lib/brand";
import { DirectBookingForm } from "@/components/direct-booking-form";

const ERROR_TEXT: Record<string, string> = {
  contact: "Add your name and a valid email.",
  dates: "Pick both check-in and check-out dates.",
  past: "Pick a check-in date from today onward.",
  range: "Check-out must be after check-in.",
  min_nights: "Your stay is shorter than the minimum night requirement.",
  guests: "Choose between 1 and 12 guests.",
  taken: "Those dates are taken. Join the waitlist below to be notified if they open!",
  agreement: "Please review and sign the rental agreement before booking.",
  closed: "Direct booking is not open for this property.",
  no_rate: "Nightly pricing is not set for this property yet.",
  unavailable: "This property is not available.",
  cancelled: "Payment was cancelled. No money was taken.",
};

export const dynamic = "force-dynamic";

export default async function BookPage({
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
  const { slug } = await params;
  const { error, paid, manual, waitlisted, hold, checkIn, checkOut, promo } =
    await searchParams;

  const property = await db.orm.public.Property.where({ slug }).first();
  if (!property || !property.isActive) notFound();

  const wifiPage = await db.orm.public.WifiPage.where({
    propertyId: property.id,
  }).first();
  if (!wifiPage) notFound();

  const brandColor = guestBrandColor(wifiPage.brandColor);

  const org = await db.orm.public.Organization.where({
    id: property.organizationId,
  }).first();
  const showPoweredBy = !org?.customDomain;

  const open =
    (property.directBookingEnabled || wifiPage.directBookingEnabled) &&
    Boolean(property.nightlyRate);
  const depositPercent = Math.min(
    100,
    Math.max(1, property.depositPercent || wifiPage.depositPercent || 20)
  );

  const [stays, bookings, seasonalRates] = await Promise.all([
    db.orm.public.Stay.where({ propertyId: property.id, status: "confirmed" }).all(),
    db.orm.public.Booking.where({ propertyId: property.id }).all(),
    db.orm.public.SeasonalRate.where({ propertyId: property.id }).all(),
  ]);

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

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100/80 text-slate-900 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-7 shadow-xl shadow-slate-900/5">
        <div className="text-center mb-6">
          <div className="mb-4 flex items-center justify-center gap-2">
            <BrandMark className="h-7 w-7" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {property.name}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mb-1.5">
            Book {property.name} direct
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Skip platform fees. Pay a {depositPercent}% deposit now and the
            balance 7 days before arrival.
          </p>
        </div>

        {paid === "1" && (
          <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            Deposit received! Your stay is confirmed and your check-in details
            will arrive by email.
          </div>
        )}
        {paid === "balance" && (
          <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            Remaining balance received — you are all set for your stay!
          </div>
        )}
        {hold === "1" && (
          <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            Refundable security deposit hold authorized.
          </div>
        )}
        {waitlisted === "1" && (
          <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
            You&apos;re on the waitlist! We&apos;ll email you the moment those
            dates open up.
          </div>
        )}
        {manual === "1" && (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Your dates are saved. The host will send a deposit link by email.
          </div>
        )}
        {error && ERROR_TEXT[error] && (
          <p className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {ERROR_TEXT[error]}
          </p>
        )}

        {!open ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600 space-y-3">
            <p>This home does not take direct bookings right now.</p>
            <Link
              href={`/w/${property.slug}/repeat-stay`}
              className="inline-block rounded-xl px-4 py-2 text-sm font-semibold text-white"
              style={{ backgroundColor: brandColor }}
            >
              Request these dates
            </Link>
          </div>
        ) : (
          <DirectBookingForm
            slug={property.slug}
            returnBase={`/w/${property.slug}/book`}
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
            initialCheckIn={checkIn}
            initialCheckOut={checkOut}
            initialPromo={promo}
          />
        )}

        <p className="mt-6 text-center text-xs text-slate-500">
          <Link
            href={`/w/${property.slug}`}
            className="underline hover:text-slate-800"
          >
            Need the Wi-Fi password?
          </Link>
        </p>

        {showPoweredBy && (
          <p className="mt-3 text-center text-[11px] text-slate-400">
            Powered by{" "}
            <Link href="/" className="font-semibold text-slate-500 hover:text-slate-700">
              Roomkey
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
