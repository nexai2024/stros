import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { SubmitButton } from "@/components/submit-button";
import {
  createPromoCodeAction,
  createUpsellAction,
  deleteUpsellAction,
  togglePromoCodeAction,
} from "./actions";

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";

export default async function PromosPage() {
  const { org } = await requireManager();

  const [promos, upsells, orders, waitlist, properties] = await Promise.all([
    db.orm.public.PromoCode.where({ organizationId: org.id })
      .orderBy((p) => p.createdAt.desc())
      .all(),
    db.orm.public.Upsell.where({ organizationId: org.id })
      .orderBy((u) => u.createdAt.desc())
      .all(),
    db.orm.public.UpsellOrder.where({ organizationId: org.id })
      .orderBy((o) => o.createdAt.desc())
      .limit(20)
      .all(),
    db.orm.public.WaitlistEntry.where({ organizationId: org.id })
      .orderBy((w) => w.createdAt.desc())
      .limit(30)
      .all(),
    db.orm.public.Property.where({ organizationId: org.id }).all(),
  ]);

  const propMap = new Map(properties.map((p) => [p.id, p.name]));

  return (
    <div className="max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Promos, Upsells &amp; Waitlist
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Boost direct conversion with promo codes, in-stay paid add-ons, and
          automatic cancellation waitlist alerts.
        </p>
      </div>

      {/* Promo Codes */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Promo &amp; Repeat-Guest Codes
        </h2>
        <form
          action={createPromoCodeAction}
          className="grid grid-cols-1 sm:grid-cols-5 gap-3 mb-6"
        >
          <input
            name="code"
            required
            placeholder="WELCOMEBACK10"
            className={`${inputClass} uppercase font-mono`}
          />
          <select name="type" defaultValue="percent" className={inputClass}>
            <option value="percent">% off</option>
            <option value="fixed">$ off</option>
          </select>
          <input
            name="value"
            type="number"
            min={1}
            required
            placeholder="10"
            className={inputClass}
          />
          <input
            name="maxUses"
            type="number"
            min={1}
            placeholder="Max uses (opt)"
            className={inputClass}
          />
          <SubmitButton
            pendingText="Adding…"
            loadingMessage="Adding promo code…"
            successMessage="Promo code added."
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Add code
          </SubmitButton>
        </form>

        {promos.length === 0 ? (
          <p className="text-sm text-slate-500">No promo codes yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {promos.map((p) => (
              <li
                key={p.id}
                className="py-3 flex items-center justify-between gap-4 text-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg">
                    {p.code}
                  </span>
                  <span className="text-slate-700 font-medium">
                    {p.type === "fixed"
                      ? `$${(p.value / 100).toFixed(0)} off`
                      : `${p.value}% off`}
                  </span>
                  <span className="text-xs text-slate-400">
                    Used {p.usedCount}
                    {p.maxUses ? ` / ${p.maxUses}` : ""}
                  </span>
                </div>
                <form action={togglePromoCodeAction}>
                  <input type="hidden" name="promoId" value={p.id} />
                  <SubmitButton
                    pendingText="Saving…"
                    loadingMessage="Updating promo code…"
                    successMessage="Promo code updated."
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      p.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {p.isActive ? "Active" : "Paused"}
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* In-Stay Upsells */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-1">
          In-Stay Upsells &amp; Add-Ons
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Shown right on the guest Wi-Fi portal after unlock (e.g. Early
          Check-in, Late Checkout, Firewood Bundle, Pet Fee).
        </p>

        {properties.length > 0 && (
          <form
            action={createUpsellAction}
            className="grid grid-cols-1 sm:grid-cols-5 gap-3 mb-6"
          >
            <select name="propertyId" className={inputClass} required>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              name="title"
              required
              placeholder="Late Checkout (1 PM)"
              className={inputClass}
            />
            <input
              name="description"
              placeholder="Sleep in two extra hours"
              className={inputClass}
            />
            <input
              name="price"
              type="number"
              min={1}
              required
              placeholder="Price ($)"
              className={inputClass}
            />
            <SubmitButton
              pendingText="Adding…"
              loadingMessage="Adding upsell…"
              successMessage="Upsell added."
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Add upsell
            </SubmitButton>
          </form>
        )}

        {upsells.length === 0 ? (
          <p className="text-sm text-slate-500">No upsells configured yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {upsells.map((u) => (
              <li
                key={u.id}
                className="py-3 flex items-center justify-between gap-4 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {u.title}{" "}
                    <span className="text-blue-600 font-bold">
                      ${(u.price / 100).toFixed(0)}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {propMap.get(u.propertyId) ?? "Property"}
                    {u.description ? ` · ${u.description}` : ""}
                  </p>
                </div>
                <form action={deleteUpsellAction}>
                  <input type="hidden" name="upsellId" value={u.id} />
                  <SubmitButton
                    pendingText="Removing…"
                    loadingMessage="Removing upsell…"
                    successMessage="Upsell removed."
                    className="text-xs font-medium text-slate-400 hover:text-red-600"
                  >
                    Remove
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}

        {orders.length > 0 && (
          <div className="mt-6 border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Recent Upsell Orders ({orders.length})
            </h3>
            <ul className="divide-y divide-slate-100 text-xs">
              {orders.map((o) => (
                <li key={o.id} className="py-2 flex justify-between">
                  <span className="text-slate-700">
                    {o.guestName ?? o.guestEmail} · ${(o.amount / 100).toFixed(0)}
                  </span>
                  <span className="capitalize font-semibold text-emerald-700">
                    {o.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Date Waitlist */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-1">
          Date Waitlist ({waitlist.length})
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Guests automatically alerted by email whenever an iCal or direct
          booking cancellation frees up their desired dates.
        </p>

        {waitlist.length === 0 ? (
          <p className="text-sm text-slate-500">
            No guests on the waitlist yet.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {waitlist.map((w) => (
              <li
                key={w.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {w.name ?? w.email}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      ({w.email})
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {propMap.get(w.propertyId) ?? "Property"} ·{" "}
                    {new Date(w.checkIn).toLocaleDateString()} →{" "}
                    {new Date(w.checkOut).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                    w.status === "notified"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {w.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
