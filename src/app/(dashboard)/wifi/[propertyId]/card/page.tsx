import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { generateQrDataUrl } from "@/lib/qr";
import { resolveGuestUrl } from "@/lib/guest-url";
import { PrintButton } from "@/components/print-button";
import { BrandMark } from "@/components/brand";

const THEMES = {
  modern: {
    label: "Modern",
    card: "border-2 border-slate-900 bg-white text-slate-900",
    eyebrow: "text-blue-600",
    sub: "text-slate-600",
  },
  cabin: {
    label: "Rustic Cabin",
    card: "border-2 border-amber-900 bg-amber-50/40 text-stone-900",
    eyebrow: "text-amber-800",
    sub: "text-stone-600",
  },
  coastal: {
    label: "Coastal",
    card: "border-2 border-teal-700 bg-cyan-50/30 text-slate-900",
    eyebrow: "text-teal-700",
    sub: "text-slate-600",
  },
  minimal: {
    label: "Minimal",
    card: "border border-slate-300 bg-white text-slate-900",
    eyebrow: "text-slate-400",
    sub: "text-slate-500",
  },
} as const;

type ThemeKey = keyof typeof THEMES;

export default async function WifiCardPage({
  params,
  searchParams,
}: {
  params: Promise<{ propertyId: string }>;
  searchParams: Promise<{ theme?: string }>;
}) {
  const [{ propertyId }, { theme }] = await Promise.all([params, searchParams]);
  const { org } = await requireMembership();

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) notFound();

  const wifiPage = await db.orm.public.WifiPage.where({
    propertyId: property.id,
  }).first();

  const activeTheme: ThemeKey =
    theme && theme in THEMES
      ? (theme as ThemeKey)
      : ((wifiPage?.cardTemplate as ThemeKey) in THEMES
          ? (wifiPage?.cardTemplate as ThemeKey)
          : "modern");
  const styles = THEMES[activeTheme];

  const captureUrl = await resolveGuestUrl(org, `/w/${property.slug}`);
  const qrDataUrl = await generateQrDataUrl(captureUrl);

  const nativeWifiQr =
    property.wifiSsid && property.wifiPassword
      ? await generateQrDataUrl(
          `WIFI:T:WPA;S:${property.wifiSsid};P:${property.wifiPassword};;`
        )
      : null;

  return (
    <div className="max-w-2xl">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff !important; }
          .print-card { box-shadow: none !important; }
        }
        @page { margin: 18mm; }
      `}</style>

      <div className="no-print flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Printable Welcome Card
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Choose a frame-ready template, print, and place next to the router.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/wifi/${property.id}`}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Back
          </Link>
          <PrintButton />
        </div>
      </div>

      {/* Theme switcher */}
      <div className="no-print mb-5 flex flex-wrap items-center gap-2">
        {(Object.keys(THEMES) as ThemeKey[]).map((key) => (
          <Link
            key={key}
            href={`/wifi/${property.id}/card?theme=${key}`}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTheme === key
                ? "bg-blue-600 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {THEMES[key].label}
          </Link>
        ))}
      </div>

      <div className={`print-card rounded-3xl p-8 sm:p-10 text-center ${styles.card}`}>
        <div className="mb-4 flex justify-center">
          <BrandMark className="h-12 w-12" />
        </div>
        <p className={`text-xs font-bold uppercase tracking-widest ${styles.eyebrow}`}>
          Welcome · Guest Wi-Fi
        </p>
        <h2 className="text-3xl font-bold tracking-tight mt-2 mb-1">
          {property.name}
        </h2>
        <p className={`text-sm mb-6 ${styles.sub}`}>
          Scan with your phone camera to unlock Wi-Fi and our local guide.
        </p>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={qrDataUrl}
          alt={`QR code for ${property.name} Wi-Fi`}
          width={240}
          height={240}
          className="mx-auto rounded-2xl border border-slate-200 bg-white p-2"
        />

        <div className={`mt-6 space-y-1 text-sm ${styles.sub}`}>
          <p>
            No camera? Visit{" "}
            <span className="font-mono font-semibold text-slate-900 break-all">
              {captureUrl}
            </span>
          </p>
          <p className="text-xs opacity-75">
            Check-in {property.checkInTime} · Check-out {property.checkOutTime}
          </p>
        </div>

        <div className="mt-6 border-t border-dashed border-slate-300 pt-4 text-xs opacity-75">
          <p>
            Scan to connect in seconds, view house tips, and unlock direct
            repeat-stay perks.
          </p>
        </div>
      </div>

      {nativeWifiQr && (
        <div className="no-print mt-6 rounded-2xl border border-slate-200 bg-white p-5 flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={nativeWifiQr}
            alt="Direct native Wi-Fi QR"
            width={88}
            height={88}
            className="rounded-lg border border-slate-200"
          />
          <div className="text-xs text-slate-600">
            <p className="font-semibold text-slate-900 text-sm">
              Backup Native Wi-Fi QR (no email gate)
            </p>
            <p className="mt-0.5 leading-relaxed">
              For cleaners or family visits: scanning this connects iPhone &amp;
              Android straight to <span className="font-mono">{property.wifiSsid}</span>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
