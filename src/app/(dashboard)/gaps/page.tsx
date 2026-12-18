import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import {
  addDays,
  dayKey,
  findFreeGaps,
  startOfUtcDay,
} from "@/lib/occupancy";
import { sendGapOfferAction } from "./actions";
import { SubmitButton } from "@/components/submit-button";

const inputClass =
  "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

export default async function GapsPage({
  searchParams,
}: {
  searchParams: Promise<{
    propertyId?: string;
    sent?: string;
    failed?: string;
    error?: string;
  }>;
}) {
  const { org } = await requireManager();
  const params = await searchParams;

  const [properties, guests, stays, bookings, history] = await Promise.all([
    db.orm.public.Property.where({ organizationId: org.id }).all(),
    db.orm.public.Guest.where({ organizationId: org.id }).all(),
    db.orm.public.Stay.where({ organizationId: org.id }).all(),
    db.orm.public.Booking.where({ organizationId: org.id }).all(),
    db.orm.public.OutboundMessage.where({
      organizationId: org.id,
      sourceModule: "gap-offer",
    })
      .orderBy((m) => m.createdAt.desc())
      .limit(10)
      .all(),
  ]);

  const selectedId = params.propertyId ?? properties[0]?.id ?? "";
  const property = properties.find((p) => p.id === selectedId) ?? properties[0];

  const today = startOfUtcDay(new Date());
  const horizon = addDays(today, 90);

  const busy = property
    ? [
        ...stays
          .filter(
            (s) => s.propertyId === property.id && s.status === "confirmed"
          )
          .map((s) => ({ start: s.checkIn, end: s.checkOut })),
        ...bookings
          .filter(
            (b) => b.propertyId === property.id && b.status !== "cancelled"
          )
          .map((b) => ({ start: b.checkIn, end: b.checkOut })),
      ]
    : [];

  const gaps = property ? findFreeGaps(busy, today, horizon, 2).slice(0, 12) : [];

  const reachable = guests.filter((g) => g.email && !g.optOutAt).length;
  const missingKey = !process.env.RESEND_API_KEY;
  const formatDay = (date: Date) =>
    date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-zinc-900 mb-1">Open-date offers</h1>
      <p className="text-sm text-zinc-500 mb-6">
        Find a free stretch on the calendar and email past guests. Opted-out
        guests are skipped.
      </p>

      {params.sent !== undefined && (
        <p className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Offer finished: {params.sent} sent, {params.failed ?? 0} failed.
        </p>
      )}

      {params.error === "missing" && (
        <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Pick a gap, a subject and a message before you send.
        </p>
      )}

      {missingKey && (
        <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          RESEND_API_KEY is not set. Sends are logged but no email leaves the
          app.
        </p>
      )}

      {properties.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-zinc-500">Add a property first.</p>
        </div>
      ) : (
        <>
          <form
            method="GET"
            className="rounded-2xl border border-zinc-200 bg-white p-5 mb-6 flex flex-wrap items-end gap-3"
          >
            <div className="min-w-[220px] flex-1">
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Property
              </label>
              <select
                name="propertyId"
                defaultValue={selectedId}
                className={inputClass}
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
            >
              Show gaps
            </button>
          </form>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5 mb-6">
            <h2 className="font-semibold text-zinc-900 mb-1">
              Free gaps, next 90 nights
            </h2>
            <p className="text-xs text-zinc-500 mb-3">
              Two nights or more, from today to {formatDay(horizon)}.
            </p>
            {gaps.length === 0 ? (
              <p className="text-sm text-zinc-400">
                No open gap of two nights or more. Sync the calendar or pick
                another property.
              </p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {gaps.map((gap) => (
                  <li
                    key={dayKey(gap.start)}
                    className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-700"
                  >
                    {formatDay(gap.start)} → {formatDay(gap.end)}
                    <span className="ml-2 text-xs text-zinc-400">
                      {gap.nights} night{gap.nights === 1 ? "" : "s"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {gaps.length > 0 && (
            <form
              action={sendGapOfferAction}
              className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 mb-8"
            >
              <input type="hidden" name="propertyId" value={property?.id ?? ""} />

              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">
                  Gap to offer
                </label>
                <select name="gap" className={inputClass} required>
                  {gaps.map((gap) => (
                    <option
                      key={dayKey(gap.start)}
                      value={`${dayKey(gap.start)}|${dayKey(gap.end)}`}
                    >
                      {formatDay(gap.start)} → {formatDay(gap.end)} ({gap.nights}{" "}
                      nights)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Channel
                </label>
                <select name="channel" defaultValue="email" className={inputClass}>
                  <option value="email">Email</option>
                  <option value="sms">SMS flash offer (Twilio)</option>
                  <option value="both">Email + SMS</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">
                    Discount percent (optional)
                  </label>
                  <input
                    name="discountPercent"
                    type="number"
                    min={0}
                    max={40}
                    defaultValue={0}
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    Above 0 makes a one-off promo code for this offer.
                  </p>
                </div>
                <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 sm:mt-6">
                  <input
                    type="checkbox"
                    name="bookingLink"
                    value="1"
                    defaultChecked
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <span className="text-sm text-slate-700 leading-snug">
                    Add the booking link and the code to each message.
                  </span>
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">
                  Subject
                </label>
                <input
                  name="subject"
                  required
                  defaultValue={`${property?.name ?? "The house"} has an open weekend`}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 mb-1">
                  Message
                </label>
                <textarea
                  name="message"
                  rows={5}
                  required
                  defaultValue={
                    "Hi! A few nights just opened up at the house. Past guests get first pick before we list them. Reply with the dates you want and we will hold them for you."
                  }
                  className={`${inputClass} resize-none`}
                />
              </div>

              <p className="text-xs text-zinc-400">
                {reachable} guest{reachable === 1 ? "" : "s"} with email and no
                opt-out. One send goes to at most 200.
              </p>

              <SubmitButton
                pendingText="Sending…"
                loadingMessage="Sending gap offer…"
                successMessage={null}
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
              >
                Send gap offer
              </SubmitButton>
            </form>
          )}

          <div className="rounded-2xl border border-zinc-200 bg-white p-6">
            <h2 className="font-semibold text-zinc-900 mb-4">Recent offers</h2>
            {history.length === 0 ? (
              <p className="text-sm text-zinc-400">No gap offers sent yet.</p>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {history.map((m) => (
                  <li
                    key={m.id}
                    className="py-2 flex items-center justify-between gap-4 text-sm"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-zinc-900">
                        {m.subject ?? "(no subject)"}
                      </span>
                      <span className="block text-xs text-zinc-400">
                        {m.to} · {new Date(m.createdAt).toLocaleDateString()}
                      </span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        m.status === "sent"
                          ? "bg-green-50 text-green-700"
                          : "bg-zinc-100 text-zinc-500"
                      }`}
                    >
                      {m.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
