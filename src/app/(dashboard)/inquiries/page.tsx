import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import {
  markInquiryBookedAction,
  markInquiryContactedAction,
  sendQuickQuoteAction,
  updateInquiryStatusAction,
} from "./actions";

function formatDay(date: Date | null) {
  if (!date) return "Flexible";
  return new Date(date).toLocaleDateString();
}

function money(cents: number) {
  return `$${Math.round(cents / 100).toLocaleString()}`;
}

const STATUSES = ["new", "contacted", "booked", "declined"] as const;

export default async function InquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const { status, q } = await searchParams;
  const { org } = await requireManager();

  const [all, properties, stays] = await Promise.all([
    db.orm.public.RepeatInquiry.where({ organizationId: org.id })
      .orderBy((i) => i.createdAt.desc())
      .all(),
    db.orm.public.Property.where({ organizationId: org.id }).all(),
    db.orm.public.Stay.where({ organizationId: org.id }).all(),
  ]);

  const propertyById = new Map(properties.map((p) => [p.id, p]));

  // Past stays and nights per guest, for the lifetime-value estimate.
  const historyByGuest = new Map<
    string,
    { stays: number; byProperty: Map<string, number>; nights: number; nightsByProperty: Map<string, number> }
  >();

  for (const stay of stays) {
    if (!stay.guestId) continue;
    const nights = Math.max(
      0,
      Math.round(
        (new Date(stay.checkOut).getTime() - new Date(stay.checkIn).getTime()) /
          86_400_000
      )
    );
    const entry =
      historyByGuest.get(stay.guestId) ?? {
        stays: 0,
        nights: 0,
        byProperty: new Map<string, number>(),
        nightsByProperty: new Map<string, number>(),
      };
    entry.stays += 1;
    entry.nights += nights;
    entry.byProperty.set(stay.propertyId, (entry.byProperty.get(stay.propertyId) ?? 0) + 1);
    entry.nightsByProperty.set(
      stay.propertyId,
      (entry.nightsByProperty.get(stay.propertyId) ?? 0) + nights
    );
    historyByGuest.set(stay.guestId, entry);
  }

  const counts: Record<string, number> = { all: all.length };
  for (const s of STATUSES) counts[s] = all.filter((i) => i.status === s).length;

  const activeStatus = status && STATUSES.includes(status as never) ? status : "all";
  const query = (q ?? "").trim().toLowerCase();

  const inquiries = all.filter((i) => {
    if (activeStatus !== "all" && i.status !== activeStatus) return false;
    if (!query) return true;
    return (
      i.name.toLowerCase().includes(query) ||
      i.email.toLowerCase().includes(query) ||
      (i.phone ?? "").toLowerCase().includes(query)
    );
  });

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Repeat Requests</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {all.length} request{all.length !== 1 ? "s" : ""} · {counts.new} new
          </p>
        </div>
        <a
          href="/inquiries/export"
          className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
        >
          Download CSV
        </a>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {(["all", ...STATUSES] as const).map((s) => (
          <Link
            key={s}
            href={`/inquiries?status=${s}${query ? `&q=${encodeURIComponent(query)}` : ""}`}
            className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
              activeStatus === s
                ? "bg-blue-600 text-white"
                : "bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            {s} ({counts[s] ?? 0})
          </Link>
        ))}

        <form action="/inquiries" method="GET" className="ml-auto flex gap-2">
          <input type="hidden" name="status" value={activeStatus} />
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Search name or email"
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <button
            type="submit"
            className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Search
          </button>
        </form>
      </div>

      {inquiries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-zinc-500">
            {all.length === 0
              ? "No requests yet. Guests reach this page from the rebooking button and from your follow-up emails. It takes dates and emails you, so you can send a Stripe, Venmo or Zelle link."
              : "No requests match this filter."}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50">
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Guest</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Property</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Dates</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Status & notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {inquiries.map((i) => {
                const property = propertyById.get(i.propertyId);
                const propertyName = property?.name ?? "your property";
                const history = i.guestId ? historyByGuest.get(i.guestId) : undefined;
                const staysHere = history?.byProperty.get(i.propertyId) ?? 0;
                const nightsHere = history?.nightsByProperty.get(i.propertyId) ?? 0;
                const rate = property?.nightlyRate ?? null;
                const lifetime = rate !== null ? nightsHere * rate : null;

                const subject = `Your stay at ${propertyName}`;
                const body = [
                  `Hi ${i.name.split(" ")[0] || "there"},`,
                  "",
                  `Thanks for your repeat-stay request for ${propertyName}${
                    i.checkIn ? ` (${formatDay(i.checkIn)} to ${formatDay(i.checkOut)})` : ""
                  }.`,
                  "",
                  "The dates are open. I can hold them for 24 hours.",
                  "Reply here and I will send the payment link.",
                ].join("\n");
                const mailto = `mailto:${i.email}?subject=${encodeURIComponent(
                  subject
                )}&body=${encodeURIComponent(body)}`;

                return (
                  <tr key={i.id} className="hover:bg-zinc-50 transition-colors align-top">
                    <td className="px-5 py-3">
                      <p className="font-medium text-zinc-900">{i.name}</p>
                      <p className="text-xs text-zinc-500">{i.email}</p>
                      {i.phone && <p className="text-xs text-zinc-400">{i.phone}</p>}
                      {i.message && (
                        <p className="text-xs text-zinc-500 mt-1 max-w-xs">{i.message}</p>
                      )}
                      <p className="mt-2 text-xs text-zinc-500">
                        {staysHere > 0 ? (
                          <>
                            <span className="font-medium text-zinc-700">
                              {staysHere} past stay{staysHere === 1 ? "" : "s"}
                            </span>{" "}
                            here
                            {lifetime !== null ? ` · ${money(lifetime)} est. value` : ""}
                          </>
                        ) : (
                          "No past stay at this property"
                        )}
                      </p>
                      <a
                        href={mailto}
                        className="mt-1 inline-block text-xs font-medium text-blue-600 hover:underline"
                      >
                        Reply by email
                      </a>
                    </td>
                    <td className="px-5 py-3 text-zinc-700">{propertyName}</td>
                    <td className="px-5 py-3 text-zinc-700 whitespace-nowrap">
                      {formatDay(i.checkIn)} → {formatDay(i.checkOut)}
                      <p className="text-xs text-zinc-400">{i.guests} guests</p>
                    </td>
                    <td className="px-5 py-3">
                      <form action={updateInquiryStatusAction} className="space-y-2">
                        <input type="hidden" name="inquiryId" value={i.id} />
                        <div className="flex items-center gap-2">
                          <select
                            name="status"
                            defaultValue={i.status}
                            className="rounded-lg border border-zinc-300 px-2 py-1 text-xs"
                          >
                            <option value="new">New</option>
                            <option value="contacted">Contacted</option>
                            <option value="booked">Booked</option>
                            <option value="declined">Declined</option>
                          </select>
                          <SubmitButton
                            pendingText="Saving…"
                            loadingMessage="Saving inquiry…"
                            successMessage="Inquiry saved."
                            className="rounded-lg border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-white"
                          >
                            Save
                          </SubmitButton>
                        </div>
                        <textarea
                          name="notes"
                          defaultValue={i.notes ?? ""}
                          rows={2}
                          placeholder="Quote, follow-up date, notes…"
                          className="w-full rounded-lg border border-zinc-300 px-2 py-1 text-xs resize-none"
                        />
                      </form>

                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        {i.status !== "booked" && i.checkIn && i.checkOut && (
                          <form action={sendQuickQuoteAction}>
                            <input type="hidden" name="inquiryId" value={i.id} />
                            <SubmitButton
                              pendingText="Sending…"
                              loadingMessage="Sending quote and pay link…"
                              successMessage="Quote and pay link sent."
                              className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
                            >
                              Send Quote &amp; Pay Link
                            </SubmitButton>
                          </form>
                        )}
                        {i.status !== "booked" && (
                          <>
                            <form action={markInquiryContactedAction}>
                              <input type="hidden" name="inquiryId" value={i.id} />
                              <SubmitButton
                                pendingText="Saving…"
                                loadingMessage="Updating inquiry…"
                                successMessage="Inquiry marked contacted."
                                className="text-xs font-medium text-blue-700 hover:underline"
                              >
                                Mark contacted
                              </SubmitButton>
                            </form>
                            <form action={markInquiryBookedAction}>
                              <input type="hidden" name="inquiryId" value={i.id} />
                              <SubmitButton
                                pendingText="Saving…"
                                loadingMessage="Updating inquiry…"
                                successMessage="Inquiry marked booked."
                                className="text-xs font-medium text-emerald-700 hover:underline"
                              >
                                Mark booked
                              </SubmitButton>
                            </form>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 mt-1">
                        {new Date(i.createdAt).toLocaleDateString()}
                        {i.lastContactedAt
                          ? ` · last contact ${new Date(i.lastContactedAt).toLocaleDateString()}`
                          : ""}
                      </p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
