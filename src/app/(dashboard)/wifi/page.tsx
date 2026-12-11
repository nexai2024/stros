import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import Link from "next/link";

export default async function WifiModulePage() {
  const { org } = await requireManager();

  const properties = await db.orm.public.Property.where({
    organizationId: org.id,
  }).all();

  const wifiPages = properties.length
    ? await db.orm.public.WifiPage.where((w) =>
        w.propertyId.in(properties.map((p) => p.id))
      ).all()
    : [];

  const wifiPageByPropertyId = Object.fromEntries(
    wifiPages.map((wp) => [wp.propertyId, wp])
  );

  // Scan counts per property
  const scanCounts: Record<string, number> = {};
  for (const p of properties) {
    const totals = await db.orm.public.WifiScan.where({
      propertyId: p.id,
    }).aggregate((a) => ({ count: a.count() }));
    scanCounts[p.id] = totals.count;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">📶 Wi-Fi Capture</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Capture real guest emails through QR-gated Wi-Fi passwords
          </p>
        </div>
      </div>

      {properties.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-zinc-500 mb-4">Add a property first to set up Wi-Fi capture.</p>
          <Link
            href="/properties/new"
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            Add Property
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {properties.map((p) => {
            const wp = wifiPageByPropertyId[p.id];
            return (
              <div
                key={p.id}
                className="rounded-2xl border border-zinc-200 bg-white p-5"
              >
                <div className="flex items-start justify-between mb-3">
                  <h3 className="font-semibold text-zinc-900">{p.name}</h3>
                  <span className="text-xs text-zinc-400">
                    {scanCounts[p.id] ?? 0} scans
                  </span>
                </div>

                {p.wifiSsid ? (
                  <p className="text-sm text-zinc-500 mb-4">
                    Network: <strong>{p.wifiSsid}</strong>
                  </p>
                ) : (
                  <p className="text-sm text-amber-600 mb-4">
                    ⚠ No Wi-Fi SSID set — edit property first
                  </p>
                )}

                <div className="flex gap-2 flex-wrap">
                  {wp && (
                    <>
                      <Link
                        href={`/wifi/${p.id}`}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
                      >
                        Manage & QR Code
                      </Link>
                      <a
                        href={`/w/${p.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
                      >
                        Preview Page ↗
                      </a>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
