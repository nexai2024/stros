import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { toggleDirectBookingAction } from "@/app/(dashboard)/properties/[id]/actions";
import Link from "next/link";
import { CopyButton } from "@/components/copy-button";
import { SubmitButton } from "@/components/submit-button";
import {
  cancelBookingAction,
  captureSecurityDepositAction,
  confirmBookingAction,
  createBalancePaymentLinkAction,
  releaseSecurityDepositAction,
  sendBalanceLinkAction,
  sendSecurityDepositLinkAction,
} from "./actions";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const STATUS_STYLE: Record<string, string> = {
  pending_deposit: "bg-amber-50 text-amber-700",
  confirmed: "bg-green-50 text-green-700",
  cancelled: "bg-zinc-100 text-zinc-500",
};

const LINK_ERRORS: Record<string, string> = {
  stripe: "Stripe is not set up. Add STRIPE_SECRET_KEY to make payment links.",
  nothing: "This booking has no deposit or balance left to collect.",
  missing: "That booking was not found.",
  link: "Stripe did not return a link. Try again.",
};

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ payLink?: string; bookingId?: string; kind?: string; error?: string }>;
}) {
  const { org } = await requireManager();
  const query = await searchParams;

  const bookings = await db.orm.public.Booking.where({
    organizationId: org.id,
  })
    .orderBy((b) => b.createdAt.desc())
    .limit(100)
    .all();

  const properties = await db.orm.public.Property.where({
    organizationId: org.id,
  }).all();
  const names = new Map(properties.map((p) => [p.id, p.name]));

  const confirmed = bookings.filter((b) => b.status === "confirmed");
  const depositTotal = confirmed.reduce((sum, b) => sum + b.depositAmount, 0);
  const nights = confirmed.reduce(
    (sum, b) =>
      sum +
      Math.max(
        0,
        Math.round(
          (new Date(b.checkOut).getTime() - new Date(b.checkIn).getTime()) /
            86_400_000
        )
      ),
    0
  );

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-zinc-900">Direct bookings</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Deposits paid through your guest booking page
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: "Bookings", value: bookings.length },
          { label: "Confirmed nights", value: nights },
          { label: "Deposits taken", value: money.format(depositTotal / 100) },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-zinc-200 bg-white p-4 text-center"
          >
            <p className="text-2xl font-bold text-zinc-900">{s.value}</p>
            <p className="text-xs text-zinc-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {query.error && LINK_ERRORS[query.error] && (
        <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {LINK_ERRORS[query.error]}
        </p>
      )}

      {query.payLink && (() => {
        const booking = bookings.find((b) => b.id === query.bookingId);
        const propertyName = booking ? names.get(booking.propertyId) : null;
        const message = booking
          ? `Hi ${booking.name}, here is the secure link for your ${query.kind ?? "payment"}${propertyName ? ` at ${propertyName}` : ""}: ${query.payLink}\n\nThe link opens a card page. The card fee is on us.`
          : query.payLink;
        return (
          <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
            <h2 className="text-sm font-semibold text-emerald-950 mb-1">
              Payment link ready. Paste it into the Airbnb chat.
            </h2>
            <p className="text-xs text-emerald-900/80 mb-3">
              The link works once and takes a card payment.
            </p>
            <textarea
              readOnly
              rows={4}
              value={message}
              className="w-full rounded-xl border border-emerald-200 bg-white p-3 font-mono text-xs text-slate-800"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <CopyButton text={message} label="Copy message" />
              <CopyButton text={query.payLink} label="Copy link only" />
            </div>
          </div>
        );
      })()}

      {/* Per-Property Direct Booking Pages Quick Controls */}
      {properties.length > 0 && (
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Direct Booking Pages by Property
          </h2>
          <div className="divide-y divide-slate-100">
            {properties.map((p) => (
              <div
                key={p.id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`h-2 w-2 rounded-full flex-none ${
                      p.directBookingEnabled ? "bg-emerald-500" : "bg-slate-300"
                    }`}
                  />
                  <Link
                    href={`/properties/${p.id}`}
                    className="font-semibold text-slate-900 hover:text-blue-600 truncate"
                  >
                    {p.name}
                  </Link>
                  <span className="text-xs font-mono text-slate-400">
                    /book/{p.slug}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {p.directBookingEnabled && (
                    <a
                      href={`/book/${p.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      Open ↗
                    </a>
                  )}
                  <form action={toggleDirectBookingAction}>
                    <input type="hidden" name="propertyId" value={p.id} />
                    <input
                      type="hidden"
                      name="enabled"
                      value={p.directBookingEnabled ? "false" : "true"}
                    />
                    <SubmitButton
                      pendingText="Updating…"
                      loadingMessage="Updating booking page…"
                      successMessage="Booking page updated."
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                        p.directBookingEnabled
                          ? "border border-slate-200 bg-white text-slate-700 hover:bg-red-50 hover:text-red-700"
                          : "bg-emerald-600 text-white hover:bg-emerald-700"
                      }`}
                    >
                      {p.directBookingEnabled ? "Turn OFF" : "Turn ON"}
                    </SubmitButton>
                  </form>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-zinc-500">
            No direct bookings yet. Turn on direct booking on a property&apos;s
            Wi-Fi page, set a nightly rate, and add the booking link to your
            listing.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50">
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Guest</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Property</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Dates</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Money</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {bookings.map((b) => (
                <tr key={b.id} className="align-top hover:bg-zinc-50 transition-colors">
                  <td className="px-5 py-3">
                    <p className="font-medium text-zinc-900">{b.name}</p>
                    <p className="text-xs text-zinc-500">{b.email}</p>
                    {b.phone && (
                      <p className="text-xs text-zinc-400">{b.phone}</p>
                    )}
                  </td>
                  <td className="px-5 py-3 text-zinc-700">
                    {names.get(b.propertyId) ?? "—"}
                  </td>
                  <td className="px-5 py-3 text-zinc-700 whitespace-nowrap">
                    {new Date(b.checkIn).toLocaleDateString()} →{" "}
                    {new Date(b.checkOut).toLocaleDateString()}
                    <p className="text-xs text-zinc-400">{b.guests} guests</p>
                    {(b.arrivalTime || b.carCount !== null) && (
                      <p className="mt-1 text-xs font-medium text-blue-700">
                        {b.arrivalTime ? `Arrival ${b.arrivalTime}` : "Arrival time not set"}
                        {b.carCount !== null
                          ? ` · ${b.carCount} car${b.carCount === 1 ? "" : "s"}`
                          : ""}
                      </p>
                    )}
                  </td>
                  <td className="px-5 py-3 text-slate-700 whitespace-nowrap">
                    <p className="font-semibold text-slate-900">
                      {money.format(b.totalAmount / 100)}
                    </p>
                    <p className="text-xs text-slate-500">
                      deposit {money.format(b.depositAmount / 100)}
                    </p>
                    {b.balanceAmount > 0 && (
                      <p className="text-xs mt-0.5">
                        {b.balancePaidAt ? (
                          <span className="text-emerald-700 font-medium">
                            Balance paid
                          </span>
                        ) : (
                          <span className="text-amber-700 font-medium">
                            Balance due: {money.format(b.balanceAmount / 100)}
                          </span>
                        )}
                      </p>
                    )}
                    {b.promoCode && (
                      <p className="text-[11px] text-blue-700 font-medium mt-0.5">
                        Promo: {b.promoCode}
                      </p>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          STATUS_STYLE[b.status] ?? "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {b.status.replace("_", " ")}
                      </span>
                      {b.checkInStatus !== "pending" && (
                        <span className="inline-block rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 capitalize">
                          {b.checkInStatus.replace("_", " ")}
                        </span>
                      )}
                      {b.agreementSignedAt && (
                        <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                          Signed
                        </span>
                      )}
                    </div>

                    {b.doorCode && (
                      <p className="mt-1.5 text-xs text-slate-600">
                        Door code:{" "}
                        <span className="font-mono font-bold text-slate-900">
                          {b.doorCode}
                        </span>
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap gap-2.5">
                      {b.status !== "confirmed" && (
                        <form action={confirmBookingAction}>
                          <input type="hidden" name="bookingId" value={b.id} />
                          <SubmitButton
                            pendingText="Confirming…"
                            loadingMessage="Confirming booking…"
                            successMessage="Booking confirmed."
                            className="text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            ✓ Confirm
                          </SubmitButton>
                        </form>
                      )}
                      {b.status === "confirmed" &&
                        b.balanceAmount > 0 &&
                        !b.balancePaidAt && (
                          <>
                            <form action={sendBalanceLinkAction}>
                              <input type="hidden" name="bookingId" value={b.id} />
                              <SubmitButton
                                pendingText="Sending…"
                                loadingMessage="Sending balance link…"
                                successMessage="Balance link sent."
                                className="text-xs font-semibold text-blue-600 hover:underline"
                              >
                                Email balance link
                              </SubmitButton>
                            </form>
                            <form action={createBalancePaymentLinkAction}>
                              <input type="hidden" name="bookingId" value={b.id} />
                              <SubmitButton
                                pendingText="Creating…"
                                loadingMessage="Creating payment link…"
                                successMessage={null}
                                className="text-xs font-semibold text-emerald-700 hover:underline"
                              >
                                Copy payment link
                              </SubmitButton>
                            </form>
                          </>
                        )}
                      {b.status === "pending_deposit" && b.depositAmount > 0 && (
                        <form action={createBalancePaymentLinkAction}>
                          <input type="hidden" name="bookingId" value={b.id} />
                          <SubmitButton
                            pendingText="Creating…"
                            loadingMessage="Creating deposit link…"
                            successMessage={null}
                            className="text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            Copy deposit link
                          </SubmitButton>
                        </form>
                      )}
                      {b.status === "confirmed" &&
                        b.securityDepositAmount > 0 &&
                        b.securityDepositStatus === "none" && (
                          <form action={sendSecurityDepositLinkAction}>
                            <input type="hidden" name="bookingId" value={b.id} />
                            <SubmitButton
                              pendingText="Sending…"
                              loadingMessage="Sending hold request…"
                              successMessage="Hold request sent."
                              className="text-xs font-semibold text-indigo-600 hover:underline"
                            >
                              Request ${Math.round(b.securityDepositAmount / 100)} hold
                            </SubmitButton>
                          </form>
                        )}
                      {b.securityDepositStatus === "authorized" && (
                        <>
                          <form action={releaseSecurityDepositAction}>
                            <input type="hidden" name="bookingId" value={b.id} />
                            <SubmitButton
                              pendingText="Releasing…"
                              loadingMessage="Releasing hold…"
                              successMessage="Hold released."
                              className="text-xs font-semibold text-emerald-700 hover:underline"
                            >
                              Release hold
                            </SubmitButton>
                          </form>
                          <form action={captureSecurityDepositAction}>
                            <input type="hidden" name="bookingId" value={b.id} />
                            <SubmitButton
                              pendingText="Capturing…"
                              loadingMessage="Capturing hold…"
                              successMessage="Hold captured."
                              className="text-xs font-semibold text-red-600 hover:underline"
                            >
                              Capture hold
                            </SubmitButton>
                          </form>
                        </>
                      )}
                      {b.status !== "cancelled" && (
                        <form action={cancelBookingAction}>
                          <input type="hidden" name="bookingId" value={b.id} />
                          <SubmitButton
                            pendingText="Cancelling…"
                            loadingMessage="Cancelling booking…"
                            successMessage="Booking cancelled."
                            className="text-xs font-medium text-slate-500 hover:text-red-600 hover:underline"
                          >
                            Cancel
                          </SubmitButton>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
