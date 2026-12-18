import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { sendCampaignAction } from "./actions";
import { SubmitButton } from "@/components/submit-button";

const inputClass =
  "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; failed?: string; error?: string }>;
}) {
  const { org } = await requireManager();
  const { sent, failed, error } = await searchParams;

  const [properties, guests, history] = await Promise.all([
    db.orm.public.Property.where({ organizationId: org.id }).all(),
    db.orm.public.Guest.where({ organizationId: org.id }).all(),
    db.orm.public.OutboundMessage.where({
      organizationId: org.id,
      sourceModule: "campaign",
    })
      .orderBy((m) => m.createdAt.desc())
      .limit(20)
      .all(),
  ]);

  const reachable = guests.filter((g) => g.email && !g.optOutAt).length;
  const missingKey = !process.env.RESEND_API_KEY;

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-zinc-900 mb-1">Win-back emails</h1>
      <p className="text-sm text-zinc-500 mb-6">
        Send one message to past guests of a property. Opted-out guests are
        always skipped.
      </p>

      {sent !== undefined && (
        <p className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Campaign finished: {sent} sent, {failed ?? 0} failed.
        </p>
      )}

      {error === "missing" && (
        <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Pick a property and fill in the subject and the message.
        </p>
      )}

      {missingKey && (
        <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          RESEND_API_KEY is not set. Sends are logged in the message log but no
          email leaves the app.
        </p>
      )}

      {properties.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-zinc-500">Add a property first.</p>
        </div>
      ) : (
        <form
          action={sendCampaignAction}
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 mb-8"
        >
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Property
            </label>
            <select name="propertyId" className={inputClass} required>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Audience segment
              </label>
              <select name="segment" defaultValue="all" className={inputClass}>
                <option value="all">All past guests</option>
                <option value="property">Stayed at this property</option>
                <option value="repeat">Repeat guests (2+ stays)</option>
                <option value="wifi">Wi-Fi QR captures only</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                CRM tag filter <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                name="tag"
                placeholder="e.g. VIP, Ski Group"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Channel
              </label>
              <select name="channel" defaultValue="email" className={inputClass}>
                <option value="email">Email</option>
                <option value="sms">SMS broadcast (Twilio)</option>
                <option value="both">Email + SMS</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Subject
            </label>
            <input
              name="subject"
              required
              placeholder="The cabin is open for fall weekends"
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Message
            </label>
            <textarea
              name="message"
              rows={6}
              required
              placeholder={"Hi! We opened the fall calendar at the cabin. Past guests get 10% off any 3-night stay before November."}
              className={`${inputClass} resize-none`}
            />
          </div>

          <p className="text-xs text-zinc-400">
            {reachable} guest{reachable === 1 ? "" : "s"} with email and no
            opt-out. A campaign sends to at most 200.
          </p>

          <SubmitButton
            pendingText="Sending campaign…"
            loadingMessage="Sending campaign…"
            successMessage={null}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            Send campaign
          </SubmitButton>
        </form>
      )}

      <div className="rounded-2xl border border-zinc-200 bg-white p-6">
        <h2 className="font-semibold text-zinc-900 mb-4">Recent campaigns</h2>
        {history.length === 0 ? (
          <p className="text-sm text-zinc-400">No campaigns sent yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {history.map((m) => (
              <li key={m.id} className="py-2 flex items-center justify-between gap-4 text-sm">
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
    </div>
  );
}
