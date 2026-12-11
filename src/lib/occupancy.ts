/**
 * Occupancy helpers: free gaps between booked nights.
 * Intervals are half-open: a stay from Sep 1 to Sep 4 covers 1, 2 and 3.
 */

export interface Interval {
  start: Date;
  end: Date;
}

export interface Gap {
  start: Date;
  end: Date;
  nights: number;
}

const DAY = 24 * 60 * 60 * 1000;

export function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY);
}

export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function findFreeGaps(
  busy: Interval[],
  from: Date,
  to: Date,
  minNights = 2
): Gap[] {
  const busyDays = new Set<string>();

  for (const interval of busy) {
    const start = Math.max(startOfUtcDay(interval.start).getTime(), from.getTime());
    const end = Math.min(startOfUtcDay(interval.end).getTime(), to.getTime());
    for (let t = start; t < end; t += DAY) {
      busyDays.add(dayKey(new Date(t)));
    }
  }

  const gaps: Gap[] = [];
  let runStart: Date | null = null;
  let runNights = 0;

  for (let t = from.getTime(); t < to.getTime(); t += DAY) {
    const day = new Date(t);
    if (busyDays.has(dayKey(day))) {
      if (runStart && runNights >= minNights) {
        gaps.push({ start: runStart, end: new Date(t), nights: runNights });
      }
      runStart = null;
      runNights = 0;
    } else {
      if (!runStart) runStart = day;
      runNights++;
    }
  }

  if (runStart && runNights >= minNights) {
    gaps.push({ start: runStart, end: to, nights: runNights });
  }

  return gaps;
}

export function nightsBetween(checkIn: Date, checkOut: Date): number {
  return Math.max(
    0,
    Math.round(
      (startOfUtcDay(checkOut).getTime() - startOfUtcDay(checkIn).getTime()) / DAY
    )
  );
}
