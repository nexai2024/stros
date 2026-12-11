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
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 mb-6">
      {/* Monthly goal */}
      <div className="mb-6">
        <div className="flex items-end justify-between gap-3 mb-1">
          <div>
            <h2 className="font-semibold text-zinc-900">
              Emails captured this month
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Goal: {goal.target} per month. Set a new goal in Settings.
            </p>
          </div>
          <p className="text-sm font-semibold text-zinc-900 whitespace-nowrap">
            {goal.captured} / {goal.target}
          </p>
        </div>
        <div className="h-2.5 w-full rounded-full bg-zinc-100 overflow-hidden">
          <div
            className={`h-full rounded-full ${
              goalPct >= 100 ? "bg-green-500" : "bg-blue-600"
            }`}
            style={{ width: `${goalPct}%` }}
          />
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          {goal.target === 0
            ? "Add a monthly goal to track your list growth."
            : remaining > 0
              ? `${remaining} more to reach the goal (${goalPct}%).`
              : "Goal reached. Guests are joining your list."}
        </p>
      </div>

      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="font-semibold text-zinc-900">Last 8 weeks</h2>
          <p className="text-sm text-zinc-500 mt-0.5">
            Scans are guests who opened the Wi-Fi page.
          </p>
        </div>
        {bestProperty && (
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
            Best: {bestProperty}
          </span>
        )}
      </div>

      {totalScans === 0 ? (
        <p className="rounded-xl bg-zinc-50 px-4 py-6 text-sm text-zinc-500 text-center">
          No scans yet. Print the QR card and put it where guests look for the
          Wi-Fi password.
        </p>
      ) : (
        <div className="flex items-end gap-2 h-28 mb-2">
          {weeks.map((week) => (
            <div key={week.label} className="flex-1 flex flex-col items-center gap-1">
              <span className="text-xs text-zinc-400">{week.count}</span>
              <div className="w-full flex-1 flex items-end">
                <div
                  className="w-full rounded-t bg-blue-500"
                  style={{
                    height: `${Math.max(
                      week.count === 0 ? 0 : 4,
                      (week.count / max) * 100
                    )}%`,
                  }}
                />
              </div>
              <span className="text-[10px] text-zinc-400 whitespace-nowrap">
                {week.label}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl bg-zinc-50 px-3 py-2">
            <p className="text-lg font-bold text-zinc-900">{s.value}</p>
            <p className="text-xs text-zinc-500">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Scan → capture drop-off per day */}
      <div className="mt-6 border-t border-zinc-100 pt-4">
        <div className="flex items-baseline justify-between mb-2">
          <h3 className="font-medium text-zinc-900 text-sm">
            Scan to email, last 14 days
          </h3>
          <span className="text-xs text-zinc-400">
            Drop-off = guests who scanned but did not enter an email
          </span>
        </div>

        {days.every((d) => d.scans === 0) ? (
          <p className="rounded-xl bg-zinc-50 px-4 py-4 text-xs text-zinc-500 text-center">
            No scans in the last 14 days.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-zinc-400">
                  <th className="py-1 pr-3 font-medium">Day</th>
                  <th className="py-1 pr-3 font-medium">Scans</th>
                  <th className="py-1 pr-3 font-medium">Captured</th>
                  <th className="py-1 font-medium">Drop-off</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {days.map((d) => {
                  const dropOff =
                    d.scans > 0
                      ? Math.round(((d.scans - d.captures) / d.scans) * 100)
                      : null;
                  return (
                    <tr key={d.label}>
                      <td className="py-1 pr-3 text-zinc-600 whitespace-nowrap">
                        {d.label}
                      </td>
                      <td className="py-1 pr-3 text-zinc-900">{d.scans}</td>
                      <td className="py-1 pr-3 text-zinc-900">{d.captures}</td>
                      <td className="py-1">
                        {dropOff === null ? (
                          <span className="text-zinc-400">—</span>
                        ) : (
                          <span
                            className={
                              dropOff >= 50
                                ? "text-amber-700 font-medium"
                                : "text-zinc-600"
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
