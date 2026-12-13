import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { createBookingAction, joinWaitlistAction } from "./actions";
import { stripeConfigured } from "@/lib/stripe";
import { BrandMark } from "@/components/brand";
import { guestBrandColor } from "@/lib/brand";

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
  unavailable: "This property is not available.",
  cancelled: "Payment was cancelled. No money was taken.",
};

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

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
  const minDate = new Date().toISOString().slice(0, 10);
  const depositPercent = Math.min(100, Math.max(1, wifiPage.depositPercent));

  const shell =
    "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";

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

        {/* Waitlist Form when dates are taken */}
        {error === "taken" && (
          <form
            action={joinWaitlistAction}
            className="mb-6 rounded-2xl border border-blue-200 bg-blue-50/50 p-4 space-y-3"
          >
            <input type="hidden" name="slug" value={property.slug} />
            <p className="text-sm font-semibold text-slate-900">
              Join the Date Waitlist
            </p>
            <div className="grid grid-cols-2 gap-2">
              <input
                name="checkIn"
                type="date"
                required
                defaultValue={checkIn ?? ""}
                min={minDate}
                className={shell}
              />
              <input
                name="checkOut"
                type="date"
                required
                defaultValue={checkOut ?? ""}
                min={minDate}
                className={shell}
              />
            </div>
            <input name="name" placeholder="Your name" className={shell} />
            <input
              name="email"
              type="email"
              required
              placeholder="you@example.com"
              className={shell}
            />
            <button
              type="submit"
              className="w-full rounded-xl py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95"
              style={{ backgroundColor: brandColor }}
            >
              Notify me if these dates open
            </button>
          </form>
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
          <form action={createBookingAction} className="space-y-4">
            <input type="hidden" name="slug" value={property.slug} />

            {/* Rate summary */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-600 space-y-1">
              <p>
                <strong className="text-slate-900">
                  {money.format((property.nightlyRate ?? 0) / 100)}/night
                </strong>{" "}
                weekday
                {property.weekendNightlyRate
                  ? ` · ${money.format(property.weekendNightlyRate / 100)}/night Fri/Sat`
                  : ""}
              </p>
              <p>
                Min stay: {property.minNights} nights
                {property.cleaningFee > 0
                  ? ` · Cleaning: ${money.format(property.cleaningFee / 100)}`
                  : ""}
                {property.taxRatePercent > 0
                  ? ` · Tax: ${property.taxRatePercent}%`
                  : ""}
              </p>
              {property.securityDepositAmount > 0 && (
                <p>
                  Refundable security deposit hold:{" "}
                  {money.format(property.securityDepositAmount / 100)}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Check-in
                </label>
                <input
                  name="checkIn"
                  type="date"
                  required
                  min={minDate}
                  className={shell}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Check-out
                </label>
                <input
                  name="checkOut"
                  type="date"
                  required
                  min={minDate}
                  className={shell}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Guests
                </label>
                <input
                  name="guests"
                  type="number"
                  min={1}
                  max={12}
                  defaultValue={2}
                  className={shell}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Promo / Referral code
                </label>
                <input
                  name="promoCode"
                  type="text"
                  defaultValue={(promo ?? "").toUpperCase()}
                  placeholder="Optional"
                  className={`${shell} uppercase font-mono`}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Your name *
              </label>
              <input name="name" type="text" required className={shell} />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Email *
              </label>
              <input name="email" type="email" required className={shell} />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Phone <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input name="phone" type="tel" className={shell} />
            </div>

            {property.rentalAgreementText && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-slate-900">
                  Short-Term Rental Agreement
                </p>
                <p className="max-h-24 overflow-y-auto text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                  {property.rentalAgreementText}
                </p>
                <input
                  name="agreementSignedName"
                  required
                  placeholder="Type your full name to e-sign *"
                  className={shell}
                />
                <label className="flex items-start gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    name="agreed"
                    required
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-blue-600"
                  />
                  <span>I have read and agree to the rental agreement.</span>
                </label>
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl py-3.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
              style={{ backgroundColor: brandColor }}
            >
              {stripeConfigured()
                ? `Pay ${depositPercent}% deposit`
                : "Reserve these dates"}
            </button>
          </form>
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
