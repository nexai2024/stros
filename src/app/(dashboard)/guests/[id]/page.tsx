import Link from "next/link";
import { notFound } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { SubmitButton } from "@/components/submit-button";
import {
  askForReviewAction,
  generateGuestReferralCodeAction,
  sendDirectGuestMessageAction,
  sendRepeatDiscountAction,
  updateGuestCrmAction,
} from "./actions";

const TOOL_NOTICE: Record<string, string> = {
  review: "Review request sent. It is in the message log.",
  discount: "Discount code created and sent.",
  noproperty: "Add a stay or a booking for this guest first, so we know the property.",
  none: "There is no phone number or email to send to.",
  nocontact: "This guest has no phone number or email.",
  nocode: "Could not make a free code. Try again.",
};

export default async function GuestDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tool?: string; code?: string; channel?: string }>;
}) {
  const { org } = await requireManager();
  const [{ id }, query] = await Promise.all([params, searchParams]);

  const guest = await db.orm.public.Guest.where({
    id,
    organizationId: org.id,
  }).first();
  if (!guest) notFound();

  const [stays, scans, consents, messages, inquiries, bookings, feedback] =
    await Promise.all([
      db.orm.public.Stay.where({ guestId: guest.id }).all(),
      db.orm.public.WifiScan.where({ guestId: guest.id }).all(),
      db.orm.public.ConsentLog.where({ guestId: guest.id }).all(),
      db.orm.public.OutboundMessage.where({ guestId: guest.id })
        .orderBy((m) => m.createdAt.desc())
        .limit(30)
        .all(),
      db.orm.public.RepeatInquiry.where({ guestId: guest.id }).all(),
      db.orm.public.Booking.where({ guestId: guest.id }).all(),
      db.orm.public.ReviewFeedback.where({ guestId: guest.id }).all(),
    ]);

  const ltvCents = bookings
    .filter((b) => b.status === "confirmed")
    .reduce((sum, b) => sum + b.totalAmount, 0);

  const fullName =
    [guest.firstName, guest.lastName].filter(Boolean).join(" ") ||
    guest.email ||
    "Guest";

  const timeline = [
    ...stays.map((s) => ({
      at: new Date(s.checkIn),
      kind: "Stay",
      title: `${s.channel.toUpperCase()} stay (${new Date(s.checkIn).toLocaleDateString()} – ${new Date(s.checkOut).toLocaleDateString()})`,
      detail: [
        s.status,
        s.arrivalTime ? `arrival ${s.arrivalTime}` : null,
        s.carCount !== null
          ? `${s.carCount} car${s.carCount === 1 ? "" : "s"}`
          : null,
      ]
        .filter(Boolean)
        .join(" · "),
    })),
    ...bookings.map((b) => ({
      at: new Date(b.createdAt),
      kind: "Booking",
      title: `Direct booking ($${Math.round(b.totalAmount / 100)})`,
      detail: [
        b.status,
        `${new Date(b.checkIn).toLocaleDateString()} – ${new Date(b.checkOut).toLocaleDateString()}`,
        b.arrivalTime ? `arrival ${b.arrivalTime}` : null,
        b.carCount !== null
          ? `${b.carCount} car${b.carCount === 1 ? "" : "s"}`
          : null,
      ]
        .filter(Boolean)
        .join(" · "),
    })),
    ...scans.map((s) => ({
      at: new Date(s.createdAt),
      kind: "Wi-Fi",
      title: "Connected via Wi-Fi QR portal",
      detail: s.ipAddress ?? "",
    })),
    ...consents.map((c) => ({
      at: new Date(c.createdAt),
      kind: "Consent",
      title: `Opted in via ${c.channel} (${c.source})`,
      detail: c.consentText.slice(0, 90),
    })),
    ...inquiries.map((i) => ({
      at: new Date(i.createdAt),
      kind: "Inquiry",
      title: `Repeat-stay request (${i.status})`,
      detail: i.message ?? "",
    })),
    ...feedback.map((f) => ({
      at: new Date(f.createdAt),
      kind: "Feedback",
      title: `Private feedback (${f.rating}/5)`,
      detail: f.message ?? "",
    })),
    ...messages.map((m) => ({
      at: new Date(m.createdAt),
      kind: m.channel.toUpperCase(),
      title: m.subject ?? `${m.channel.toUpperCase()} sent (${m.sourceModule})`,
      detail: m.status,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link
          href="/guests"
          className="text-xs font-semibold text-blue-600 hover:underline"
        >
          ← Back to Guests
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{fullName}</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {guest.email ?? "No email"}
              {guest.phone ? ` · ${guest.phone}` : ""} · Source: {guest.source}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(guest.tags ?? []).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
              >
                {tag}
              </span>
            ))}
            {guest.optOutAt ? (
              <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                Opted out
              </span>
            ) : (
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                Subscribed
              </span>
            )}
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              LTV: ${Math.round(ltvCents / 100).toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {query.tool && TOOL_NOTICE[query.tool] && (
        <p className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          {TOOL_NOTICE[query.tool]}
          {query.tool === "discount" && query.code ? (
            <span className="ml-2 font-mono font-bold">{query.code}</span>
          ) : null}
          {query.tool === "discount" && query.channel === "email" ? (
            <span className="ml-2 text-blue-700">(sent by email)</span>
          ) : null}
        </p>
      )}

      {/* Two guest tools: review ask and repeat discount. */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-1">
          Guest tools
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Send one message in two taps. SMS goes first when the guest has a
          phone; email is the fallback.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <form action={askForReviewAction} className="space-y-2">
            <input type="hidden" name="guestId" value={guest.id} />
            <p className="text-sm font-medium text-slate-900">Ask for a review</p>
            <p className="text-xs text-slate-500">
              Sends the review page link for the latest property.
            </p>
            <SubmitButton
              pendingText="Sending…"
              loadingMessage="Sending review request…"
              successMessage="Review request sent."
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              Ask for a review
            </SubmitButton>
          </form>

          <form action={sendRepeatDiscountAction} className="space-y-2">
            <input type="hidden" name="guestId" value={guest.id} />
            <p className="text-sm font-medium text-slate-900">Repeat discount</p>
            <div className="flex items-center gap-2">
              <input
                name="percent"
                type="number"
                min={1}
                max={50}
                defaultValue={10}
                className="w-20 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <span className="text-sm text-slate-500">% off</span>
            </div>
            <p className="text-xs text-slate-500">
              Makes a code that ends in 60 days, then sends the booking link.
            </p>
            <SubmitButton
              pendingText="Sending…"
              loadingMessage="Creating and sending code…"
              successMessage="Discount code sent."
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              Send code
            </SubmitButton>
          </form>
        </div>
      </div>

      {/* CRM Notes, Tags & Referral Code */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            CRM Profile &amp; Tags
          </h2>
          <form action={updateGuestCrmAction} className="space-y-3">
            <input type="hidden" name="guestId" value={guest.id} />
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Tags (comma-separated)
              </label>
              <input
                name="tags"
                defaultValue={(guest.tags ?? []).join(", ")}
                placeholder="VIP, Has Dog, Ski Group"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Host notes
              </label>
              <textarea
                name="notes"
                rows={3}
                defaultValue={guest.notes ?? ""}
                placeholder="Preferences, family details, special requests..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <SubmitButton
              pendingText="Saving…"
              loadingMessage="Saving guest details…"
              successMessage="Guest details saved."
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              Save CRM details
            </SubmitButton>
          </form>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Personal Referral Code
            </p>
            {guest.referralCode ? (
              <p className="font-mono text-sm font-bold text-blue-700 bg-blue-50 inline-block px-3 py-1 rounded-lg">
                {guest.referralCode}
              </p>
            ) : (
              <form action={generateGuestReferralCodeAction}>
                <input type="hidden" name="guestId" value={guest.id} />
                <SubmitButton
                  pendingText="Generating…"
                  loadingMessage="Generating referral code…"
                  successMessage="Referral code created."
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  + Generate referral code
                </SubmitButton>
              </form>
            )}
          </div>
        </div>

        {/* Direct Guest Inbox (Email / SMS) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Send Direct Message
          </h2>
          <form action={sendDirectGuestMessageAction} className="space-y-3">
            <input type="hidden" name="guestId" value={guest.id} />
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Channel
              </label>
              <select
                name="channel"
                defaultValue="email"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="email" disabled={!guest.email}>
                  Email {guest.email ? `(${guest.email})` : "(none)"}
                </option>
                <option value="sms" disabled={!guest.phone}>
                  SMS {guest.phone ? `(${guest.phone})` : "(none)"}
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Subject (email only)
              </label>
              <input
                name="subject"
                placeholder={`Quick note from ${org.name}`}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Message
              </label>
              <textarea
                name="body"
                rows={3}
                required
                placeholder="Write a personal note..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <SubmitButton
              pendingText="Sending…"
              loadingMessage="Sending message…"
              successMessage="Message sent."
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              Send message
            </SubmitButton>
          </form>
        </div>
      </div>

      {/* Unified Activity Timeline */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Activity Timeline ({timeline.length})
        </h2>
        {timeline.length === 0 ? (
          <p className="text-sm text-slate-500">No activity recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {timeline.map((item, idx) => (
              <li key={idx} className="py-3 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {item.kind}
                    </span>
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {item.title}
                    </p>
                  </div>
                  {item.detail && (
                    <p className="mt-1 text-xs text-slate-500">{item.detail}</p>
                  )}
                </div>
                <span className="text-xs text-slate-400 whitespace-nowrap">
                  {item.at.toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
