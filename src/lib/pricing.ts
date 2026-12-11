/**
 * Dynamic direct-booking pricing engine.
 * Calculates weekday, Fri/Sat weekend, and seasonal nightly rates, plus
 * cleaning fee, promo/referral discounts, taxes, and deposit/balance split.
 */

export interface SeasonalRateInput {
  label: string;
  startDate: Date;
  endDate: Date;
  nightlyRate: number;
  minNights: number | null;
}

export interface PromoInput {
  code: string;
  type: string; // percent | fixed
  value: number;
}

export interface PriceQuote {
  nights: number;
  effectiveMinNights: number;
  accommodationSubtotal: number; // cents
  cleaningFee: number; // cents
  discountAmount: number; // cents
  taxAmount: number; // cents
  totalAmount: number; // cents
  depositAmount: number; // cents
  balanceAmount: number; // cents
  appliedPromoCode: string | null;
  nightBreakdown: { date: string; rate: number; source: string }[];
}

export function calculateStayQuote({
  checkIn,
  checkOut,
  baseNightlyRate,
  weekendNightlyRate,
  cleaningFee = 0,
  taxRatePercent = 0,
  minNights = 2,
  depositPercent = 20,
  seasonalRates = [],
  promo = null,
}: {
  checkIn: Date;
  checkOut: Date;
  baseNightlyRate: number;
  weekendNightlyRate?: number | null;
  cleaningFee?: number;
  taxRatePercent?: number;
  minNights?: number;
  depositPercent?: number;
  seasonalRates?: SeasonalRateInput[];
  promo?: PromoInput | null;
}): PriceQuote {
  const start = new Date(
    Date.UTC(checkIn.getUTCFullYear(), checkIn.getUTCMonth(), checkIn.getUTCDate())
  );
  const end = new Date(
    Date.UTC(checkOut.getUTCFullYear(), checkOut.getUTCMonth(), checkOut.getUTCDate())
  );

  const nightBreakdown: { date: string; rate: number; source: string }[] = [];
  let effectiveMinNights = Math.max(1, minNights);
  let accommodationSubtotal = 0;

  const cursor = new Date(start);
  while (cursor < end) {
    const seasonal = seasonalRates.find((r) => {
      const rStart = new Date(r.startDate);
      const rEnd = new Date(r.endDate);
      return cursor >= rStart && cursor <= rEnd;
    });

    const dow = cursor.getUTCDay(); // 5 = Fri, 6 = Sat
    const isWeekend = dow === 5 || dow === 6;

    let rate = baseNightlyRate;
    let source = "standard";

    if (seasonal) {
      rate = seasonal.nightlyRate;
      source = seasonal.label;
      if (seasonal.minNights && seasonal.minNights > effectiveMinNights) {
        effectiveMinNights = seasonal.minNights;
      }
    } else if (isWeekend && weekendNightlyRate && weekendNightlyRate > 0) {
      rate = weekendNightlyRate;
      source = "weekend";
    }

    accommodationSubtotal += rate;
    nightBreakdown.push({
      date: cursor.toISOString().slice(0, 10),
      rate,
      source,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  let discountAmount = 0;
  let appliedPromoCode: string | null = null;
  if (promo) {
    appliedPromoCode = promo.code;
    if (promo.type === "fixed") {
      discountAmount = Math.min(accommodationSubtotal, Math.max(0, promo.value));
    } else {
      const pct = Math.min(100, Math.max(0, promo.value));
      discountAmount = Math.round((accommodationSubtotal * pct) / 100);
    }
  }

  const taxableBase = Math.max(0, accommodationSubtotal - discountAmount) + cleaningFee;
  const taxAmount = Math.round((taxableBase * Math.max(0, taxRatePercent)) / 100);
  const totalAmount = taxableBase + taxAmount;

  const clampedDepositPct = Math.min(100, Math.max(1, depositPercent));
  const depositAmount = Math.max(
    100,
    Math.round((totalAmount * clampedDepositPct) / 100)
  );
  const balanceAmount = Math.max(0, totalAmount - depositAmount);

  return {
    nights: nightBreakdown.length,
    effectiveMinNights,
    accommodationSubtotal,
    cleaningFee,
    discountAmount,
    taxAmount,
    totalAmount,
    depositAmount,
    balanceAmount,
    appliedPromoCode,
    nightBreakdown,
  };
}
