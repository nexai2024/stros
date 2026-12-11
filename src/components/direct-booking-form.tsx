"use client";

import { useMemo, useState } from "react";
import { createBookingAction, joinWaitlistAction } from "@/app/w/[slug]/book/actions";

interface BusyRange {
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
}

interface SeasonalRateItem {
  label: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  nightlyRate: number; // cents
  minNights: number | null;
}

interface Props {
  slug: string;
  returnBase: string;
  brandColor: string;
  nightlyRate: number; // cents
  weekendNightlyRate: number | null;
  cleaningFee: number; // cents
  taxRatePercent: number;
  minNights: number;
  maxGuests: number;
  depositPercent: number;
  securityDepositAmount: number; // cents
  rentalAgreementText: string | null;
  stripeReady: boolean;
  busyRanges: BusyRange[];
  seasonalRates: SeasonalRateItem[];
  initialCheckIn?: string;
  initialCheckOut?: string;
}

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";

export function DirectBookingForm({
  slug,
  returnBase,
  brandColor,
  nightlyRate,
  weekendNightlyRate,
  cleaningFee,
  taxRatePercent,
  minNights,
  maxGuests,
  depositPercent,
  securityDepositAmount,
  rentalAgreementText,
  stripeReady,
  busyRanges,
  seasonalRates,
  initialCheckIn = "",
  initialCheckOut = "",
}: Props) {
  const minDate = new Date().toISOString().slice(0, 10);
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guests, setGuests] = useState(Math.min(2, maxGuests));

  const quote = useMemo(() => {
    if (!checkIn || !checkOut || checkOut <= checkIn) return null;
    const start = new Date(`${checkIn}T00:00:00Z`);
    const end = new Date(`${checkOut}T00:00:00Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;

    const overlaps = busyRanges.some(
      (b) => checkIn < b.end && checkOut > b.start
    );

    let nights = 0;
    let subtotal = 0;
    let effectiveMin = Math.max(1, minNights);

    const cursor = new Date(start);
    while (cursor < end && nights < 90) {
      const iso = cursor.toISOString().slice(0, 10);
      const seasonal = seasonalRates.find(
        (r) => iso >= r.startDate && iso <= r.endDate
      );
      const dow = cursor.getUTCDay();
      const isWeekend = dow === 5 || dow === 6;

      let rate = nightlyRate;
      if (seasonal) {
        rate = seasonal.nightlyRate;
        if (seasonal.minNights && seasonal.minNights > effectiveMin) {
          effectiveMin = seasonal.minNights;
        }
      } else if (isWeekend && weekendNightlyRate && weekendNightlyRate > 0) {
        rate = weekendNightlyRate;
      }

      subtotal += rate;
      nights += 1;
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    const taxable = subtotal + cleaningFee;
    const tax = Math.round((taxable * Math.max(0, taxRatePercent)) / 100);
    const total = taxable + tax;
    const pct = Math.min(100, Math.max(1, depositPercent));
    const deposit = Math.max(100, Math.round((total * pct) / 100));
    const balance = Math.max(0, total - deposit);

    return {
      nights,
      effectiveMin,
      subtotal,
      tax,
      total,
      deposit,
      balance,
      overlaps,
      tooShort: nights < effectiveMin,
    };
  }, [
    checkIn,
    checkOut,
    busyRanges,
    seasonalRates,
    nightlyRate,
    weekendNightlyRate,
    cleaningFee,
    taxRatePercent,
    minNights,
    depositPercent,
  ]);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between border-b border-slate-100 pb-4">
        <div>
          <span className="text-2xl font-bold text-slate-950">
            {money.format(nightlyRate / 100)}
          </span>
          <span className="text-sm text-slate-500"> / night</span>
          {weekendNightlyRate && weekendNightlyRate > 0 && (
            <p className="text-xs text-slate-500 mt-0.5">
              Fri/Sat {money.format(weekendNightlyRate / 100)}/night · Min{" "}
              {minNights} nights
            </p>
          )}
        </div>
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
          No OTA fees
        </span>
      </div>

      <form action={createBookingAction} className="space-y-4">
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="returnBase" value={returnBase} />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Check-in
            </label>
            <input
              name="checkIn"
              type="date"
              required
              min={minDate}
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Check-out
            </label>
            <input
              name="checkOut"
              type="date"
              required
              min={checkIn || minDate}
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {/* Live Availability & Price Breakdown */}
        {quote && quote.overlaps && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-2">
            <p className="font-semibold">
              Those dates overlap an existing reservation.
            </p>
            <p>
              Pick different dates above, or join the waitlist below to get
              emailed if these dates open up.
            </p>
          </div>
        )}

        {quote && !quote.overlaps && quote.tooShort && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-900">
            Minimum stay for these dates is {quote.effectiveMin} nights (you
            selected {quote.nights}).
          </div>
        )}

        {quote && !quote.overlaps && !quote.tooShort && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-sm space-y-2">
            <div className="flex justify-between text-slate-600">
              <span>
                {quote.nights} night{quote.nights === 1 ? "" : "s"}
              </span>
              <span className="font-medium text-slate-900">
                {money.format(quote.subtotal / 100)}
              </span>
            </div>
            {cleaningFee > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Cleaning fee</span>
                <span className="font-medium text-slate-900">
                  {money.format(cleaningFee / 100)}
                </span>
              </div>
            )}
            {quote.tax > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Taxes ({taxRatePercent}%)</span>
                <span className="font-medium text-slate-900">
                  {money.format(quote.tax / 100)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-950">
              <span>Total</span>
              <span>{money.format(quote.total / 100)}</span>
            </div>
            <div className="flex justify-between text-xs text-blue-700 font-semibold">
              <span>Due today ({depositPercent}% deposit)</span>
              <span>{money.format(quote.deposit / 100)}</span>
            </div>
            {quote.balance > 0 && (
              <p className="text-[11px] text-slate-500">
                Remaining {money.format(quote.balance / 100)} due 7 days before
                check-in.
                {securityDepositAmount > 0
                  ? ` Refundable ${money.format(securityDepositAmount / 100)} security deposit hold applies.`
                  : ""}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Guests (max {maxGuests})
            </label>
            <input
              name="guests"
              type="number"
              min={1}
              max={maxGuests}
              value={guests}
              onChange={(e) => setGuests(Number(e.target.value))}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Promo / Referral
            </label>
            <input
              name="promoCode"
              type="text"
              placeholder="Optional"
              className={`${inputClass} uppercase font-mono`}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Full name *
          </label>
          <input name="name" type="text" required placeholder="Alex Morgan" className={inputClass} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Email *
            </label>
            <input name="email" type="email" required placeholder="you@example.com" className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Phone (optional)
            </label>
            <input name="phone" type="tel" placeholder="(555) 123-4567" className={inputClass} />
          </div>
        </div>

        {rentalAgreementText && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
            <p className="text-xs font-semibold text-slate-900">
              Rental Agreement
            </p>
            <p className="max-h-24 overflow-y-auto text-xs text-slate-600 whitespace-pre-line leading-relaxed">
              {rentalAgreementText}
            </p>
            <input
              name="agreementSignedName"
              required
              placeholder="Type your full name to e-sign *"
              className={inputClass}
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
          disabled={Boolean(quote?.overlaps || quote?.tooShort)}
          className="w-full rounded-xl py-3.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-50"
          style={{ backgroundColor: brandColor }}
        >
          {stripeReady
            ? quote && !quote.overlaps && !quote.tooShort
              ? `Reserve — Pay ${money.format(quote.deposit / 100)} deposit`
              : `Reserve — Pay ${depositPercent}% deposit`
            : "Reserve these dates"}
        </button>
      </form>

      {/* Inline Waitlist form if selected dates overlap */}
      {quote?.overlaps && (
        <form
          action={joinWaitlistAction}
          className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 space-y-3"
        >
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="returnBase" value={returnBase} />
          <input type="hidden" name="checkIn" value={checkIn} />
          <input type="hidden" name="checkOut" value={checkOut} />
          <p className="text-xs font-semibold text-slate-900">
            Want {checkIn} → {checkOut}? Join the waitlist
          </p>
          <input name="name" placeholder="Your name" className={inputClass} />
          <input
            name="email"
            type="email"
            required
            placeholder="you@example.com"
            className={inputClass}
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Notify me if these dates open
          </button>
        </form>
      )}
    </div>
  );
}
