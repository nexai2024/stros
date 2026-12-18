import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";
import Link from "next/link";
import { toggleDirectBookingAction } from "./[id]/actions";
import { SubmitButton } from "@/components/submit-button";

export default async function PropertiesPage() {
  const { org } = await requireMembership();

  const properties = await db.orm.public.Property.where({
    organizationId: org.id,
  }).all();

  const stats = await Promise.all(
    properties.map(async (p) => {
      const [scans, converted] = await Promise.all([
        db.orm.public.WifiScan.where({ propertyId: p.id }).aggregate((a) => ({
          count: a.count(),
        })),
        db.orm.public.WifiScan.where({ propertyId: p.id, converted: true }).aggregate(
          (a) => ({ count: a.count() })
        ),
      ]);
      const rate =
        scans.count > 0 ? Math.round((converted.count / scans.count) * 100) : null;
      return { scans: scans.count, converted: converted.count, rate };
    })
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-zinc-900">Properties</h1>
        <Link
          href="/properties/new"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
        >
          + Add Property
        </Link>
      </div>

      {properties.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-zinc-500 mb-4">No properties yet.</p>
          <Link
            href="/properties/new"
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            Add your first property
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {properties.map((p, index) => {
            const s = stats[index];
            return (
              <div
                key={p.id}
                className="rounded-2xl border border-zinc-200 bg-white p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/properties/${p.id}`}
                      className="font-semibold text-zinc-900 hover:text-blue-600"
                    >
                      {p.name}
                    </Link>
                    {p.address && (
                      <p className="text-sm text-zinc-500 mt-0.5 truncate">{p.address}</p>
                    )}
                  </div>
                  {p.isActive ? (
                    <span className="text-xs rounded-full bg-green-50 px-2.5 py-0.5 text-green-700 flex-none">
                      Live
                    </span>
                  ) : (
                    <span className="text-xs rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800 flex-none">
                      Paused
                    </span>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-3 text-xs text-zinc-500">
                  {p.wifiSsid && <span>📶 {p.wifiSsid}</span>}
                  {p.icalUrl && <span>📅 iCal</span>}
                  <span>👁 {s.scans} scans</span>
                  <span>✉ {s.converted} emails</span>
                  {s.rate !== null && (
                    <span className="font-medium text-zinc-700">{s.rate}% conversion</span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Link
                    href={`/properties/${p.id}`}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Edit property
                  </Link>
                  <Link
                    href={`/wifi/${p.id}`}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    QR code
                  </Link>
                  <a
                    href={`/w/${p.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Guest page ↗
                  </a>
                  {p.directBookingEnabled && (
                    <a
                      href={`/book/${p.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      Booking page ↗
                    </a>
                  )}
                  <form action={toggleDirectBookingAction} className="ml-auto">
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
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                        p.directBookingEnabled
                          ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      Direct Booking: {p.directBookingEnabled ? "ON" : "OFF"}
                    </SubmitButton>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
