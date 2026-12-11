/**
 * Dashboard funnel: monthly goal, 8-week scan chart, 14-day drop-off and the
 * numbers that matter to a solo host. Presentational only — the dashboard page
 * does the queries.
 */

interface WeekPoint {
  label: string;
  count: number;
}

interface DayPoint {
  label: string;
  scans: number;
  captures: number;
}

interface Props {
  weeks: WeekPoint[];
  totalScans: number;
  captures: number;
  conversion: number | null;
  optOuts: number;
  inquiries: number;
  booked: number;
  bestProperty: string | null;
  goal: { captured: number; target: number };
  days: DayPoint[];
}

export function Analytics({
  weeks,
  totalScans,
  captures,
  conversion,
  optOuts,
  inquiries,
  booked,
  bestProperty,
  goal,
  days,
}: Props) {
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const goalPct =
    goal.target > 0
      ? Math.min(100, Math.round((goal.captured / goal.target) * 100))
      : 0;
  const remaining = Math.max(0, goal.target - goal.captured);

  const stats = [
    { label: "QR scans", value: totalScans },
    { label: "Emails captured", value: captures },
    { label: "Scan → email", value: conversion === null ? "—" : `${conversion}%` },
    { label: "Repeat requests", value: inquiries },
    { label: "Booked returns", value: booked },
    { label: "Opted out", value: optOuts },
  ];

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs mb-6">
      {/* Monthly goal */}
      <div className="mb-7">
        <div className="flex items-end justify-between gap-3 mb-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Emails captured this month
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Goal: {goal.target} per month. Adjust anytime in Settings.
            </p>
          </div>
          <p className="text-sm font-bold text-slate-900 whitespace-nowrap">
            {goal.captured}{" "}
            <span className="font-normal text-slate-400">/ {goal.target}</span>
          </p>
        </div>
        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              goalPct >= 100
                ? "bg-emerald-500"
                : "bg-gradient-to-r from-blue-600 to-indigo-500"
            }`}
            style={{ width: `${goalPct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {goal.target === 0
            ? "Add a monthly goal to track your list growth."
            : remaining > 0
              ? `${remaining} more to reach the goal (${goalPct}%).`
              : "Goal reached! Guests are actively joining your list."}
        </p>
      </div>

      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Last 8 weeks
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Scans are guests who opened your Wi-Fi page.
          </p>
        </div>
        {bestProperty && (
          <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            Top: {bestProperty}
          </span>
        )}
      </div>

      {totalScans === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-7 text-sm text-slate-500 text-center">
          No scans yet. Print your QR card and place it where guests look for
          the Wi-Fi password.
        </p>
      ) : (
        <div className="flex items-end gap-2.5 h-32 mb-2 pt-2">
          {weeks.map((week) => (
            <div
              key={week.label}
              className="flex-1 flex flex-col items-center gap-1.5"
            >
              <span className="text-xs font-medium text-slate-600">
                {week.count}
              </span>
              <div className="w-full flex-1 flex items-end">
                <div
                  className="w-full rounded-t-lg bg-gradient-to-t from-blue-600 to-blue-400 transition-all"
                  style={{
                    height: `${Math.max(
                      week.count === 0 ? 0 : 6,
                      (week.count / max) * 100
                    )}%`,
                  }}
                />
              </div>
              <span className="text-[11px] text-slate-500 whitespace-nowrap">
                {week.label}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-3"
          >
            <p className="text-lg font-bold text-slate-900">{s.value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Scan → capture drop-off per day */}
      <div className="mt-6 border-t border-slate-100 pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h3 className="font-semibold text-slate-900 text-sm">
            Scan to email, last 14 days
          </h3>
          <span className="text-xs text-slate-500">
            Drop-off = scanned without entering an email
          </span>
        </div>

        {days.every((d) => d.scans === 0) ? (
          <p className="rounded-xl bg-slate-50 px-4 py-4 text-xs text-slate-500 text-center">
            No scans in the last 14 days.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-left text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Day</th>
                  <th className="py-2 pr-3 font-semibold">Scans</th>
                  <th className="py-2 pr-3 font-semibold">Captured</th>
                  <th className="py-2 font-semibold">Drop-off</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {days.map((d) => {
                  const dropOff =
                    d.scans > 0
                      ? Math.round(((d.scans - d.captures) / d.scans) * 100)
                      : null;
                  return (
                    <tr key={d.label} className="hover:bg-slate-50/60">
                      <td className="py-2 pr-3 text-slate-700 font-medium whitespace-nowrap">
                        {d.label}
                      </td>
                      <td className="py-2 pr-3 text-slate-900">{d.scans}</td>
                      <td className="py-2 pr-3 text-slate-900">{d.captures}</td>
                      <td className="py-2">
                        {dropOff === null ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <span
                            className={
                              dropOff >= 50
                                ? "rounded-full bg-amber-50 px-2 py-0.5 text-amber-700 font-semibold"
                                : "text-slate-700 font-medium"
                            }
                          >
                            {dropOff}%
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
