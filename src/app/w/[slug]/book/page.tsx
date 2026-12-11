import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { createBookingAction } from "./actions";
import { stripeConfigured } from "@/lib/stripe";

const ERROR_TEXT: Record<string, string> = {
  contact: "Add your name and a valid email.",
  dates: "Pick both dates.",
  past: "Pick a check-in date from today onward.",
  range: "Check-out must be after check-in.",
  guests: "Choose between 1 and 12 guests.",
  taken: "Those dates are taken. Try other dates or request a stay.",
  closed: "Direct booking is not open for this property.",
  unavailable: "This property is not available.",
  cancelled: "Payment was cancelled. No money was taken.",
};

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    error?: string;
    paid?: string;
    manual?: string;
  }>;
}) {
  const { slug } = await params;
  const { error, paid, manual } = await searchParams;

  const property = await db.orm.public.Property.where({ slug }).first();
  if (!property || !property.isActive) notFound();

  const wifiPage = await db.orm.public.WifiPage.where({
    propertyId: property.id,
  }).first();
  if (!wifiPage) notFound();

  const open =
    wifiPage.directBookingEnabled && Boolean(property.nightlyRate);
  const minDate = new Date().toISOString().slice(0, 10);
  const depositPercent = Math.min(100, Math.max(1, wifiPage.depositPercent));

  const shell =
    "w-full rounded-xl border border-zinc-200 px-4 py-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-10"
      style={{ fontFamily: "system-ui, sans-serif" }}
    >
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div
            className="inline-flex h-14 w-14 items-center justify-center rounded-2xl text-2xl mb-4"
            style={{ backgroundColor: `${wifiPage.brandColor}20` }}
          >
            📅
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 mb-2">
            Book {property.name} direct
          </h1>
          <p className="text-sm text-zinc-500 leading-relaxed">
            No booking fee. Pay a {depositPercent}% deposit now and the rest
            before you arrive.
          </p>
        </div>

        {paid === "1" && (
          <div className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            Deposit received. The host confirms your stay by email within one
            day.
          </div>
        )}

        {manual === "1" && (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Your dates are saved. The host sends a deposit link by email.
          </div>
        )}

        {error && ERROR_TEXT[error] && (
          <p className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {ERROR_TEXT[error]}
          </p>
        )}

        {!open ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 text-sm text-zinc-600 space-y-3">
            <p>
              This home does not take direct bookings right now.
            </p>
            <Link
              href={`/w/${property.slug}/repeat-stay`}
              className="inline-block rounded-lg px-4 py-2 text-sm font-semibold text-white"
              style={{ backgroundColor: wifiPage.brandColor }}
            >
              Request these dates
            </Link>
          </div>
        ) : (
          <form action={createBookingAction} className="space-y-4">
            <input type="hidden" name="slug" value={property.slug} />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">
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
                <label className="block text-sm font-medium text-zinc-700 mb-1">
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

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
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
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Your name *
              </label>
              <input name="name" type="text" required className={shell} />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Email *
              </label>
              <input name="email" type="email" required className={shell} />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Phone <span className="text-zinc-400 font-normal">(optional)</span>
              </label>
              <input name="phone" type="tel" className={shell} />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl py-3.5 text-sm font-semibold text-white transition-colors"
              style={{ backgroundColor: wifiPage.brandColor }}
            >
              {stripeConfigured()
                ? `Pay ${depositPercent}% deposit`
                : "Reserve these dates"}
            </button>

            <p className="text-xs text-zinc-400 text-center leading-relaxed">
              {money.format(property.nightlyRate ?? 0)} per night · check-in{" "}
              {property.checkInTime}, check-out {property.checkOutTime}. The
              deposit is {depositPercent}% of the total.
            </p>
          </form>
        )}

        <p className="mt-8 text-center text-xs text-zinc-400">
          <Link
            href={`/w/${property.slug}`}
            className="underline hover:text-zinc-600"
          >
            Need the Wi-Fi password?
          </Link>
        </p>
      </div>
    </div>
  );
}
