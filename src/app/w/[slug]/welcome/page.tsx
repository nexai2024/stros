import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { guestBrandColor, withAlpha } from "@/lib/brand";

/**
 * Digital welcome card. One page a guest can bookmark for the whole stay:
 * times, Wi-Fi network name, house rules, TV notes and checkout.
 * The Wi-Fi password is never shown here — it stays behind the QR capture.
 */
export default async function WelcomeCardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const property = await db.orm.public.Property.where({ slug }).first();
  if (!property || !property.isActive) notFound();

  const wifiPage = await db.orm.public.WifiPage.where({
    propertyId: property.id,
  }).first();
  if (!wifiPage) notFound();

  const accent = guestBrandColor(wifiPage.brandColor);

  const sections = [
    wifiPage.houseRules
      ? { title: "House rules", body: wifiPage.houseRules }
      : null,
    wifiPage.tvInfo ? { title: "TV & streaming", body: wifiPage.tvInfo } : null,
    wifiPage.checkOutInfo
      ? { title: "Before you leave", body: wifiPage.checkOutInfo }
      : null,
  ].filter((s): s is { title: string; body: string } => s !== null);

  const canReview = wifiPage.reviewRequestEnabled && Boolean(wifiPage.reviewUrl);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100/80 text-slate-900 flex flex-col items-center px-4 py-10">
      <div className="w-full max-w-md">
        <header className="flex items-center gap-3 mb-6">
          <BrandMark className="h-8 w-8" />
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-slate-900 truncate">
              {property.name}
            </p>
            <p className="text-xs text-slate-500">Welcome card</p>
          </div>
        </header>

        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mb-2">
            Welcome to {property.name}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Save this page for your stay. It has the times, the house rules and
            the way to get online.
          </p>
        </div>

        <div
          className="rounded-2xl border p-5 mb-4"
          style={{
            borderColor: withAlpha(accent, 0.25),
            backgroundColor: withAlpha(accent, 0.06),
          }}
        >
          <div className="flex items-center justify-between text-sm">
            <div>
              <p className="text-xs text-slate-500">Check-in</p>
              <p className="font-semibold text-slate-900">
                from {property.checkInTime}
              </p>
            </div>
            <div
              className="h-8 w-px"
              style={{ backgroundColor: withAlpha(accent, 0.25) }}
            />
            <div className="text-right">
              <p className="text-xs text-slate-500">Check-out</p>
              <p className="font-semibold text-slate-900">
                by {property.checkOutTime}
              </p>
            </div>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs mb-4">
          <h2 className="text-sm font-semibold text-slate-900 mb-2">Wi-Fi</h2>
          {property.wifiSsid ? (
            <>
              <p className="text-sm text-slate-600">
                Network:{" "}
                <span className="font-mono font-semibold text-slate-900">
                  {property.wifiSsid}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                The password sits behind one quick step. Open the Wi-Fi page and
                it shows on your phone.
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-500">
              Ask your host for the network name.
            </p>
          )}
          <Link
            href={`/w/${property.slug}`}
            className="mt-3 inline-block rounded-xl px-4 py-2 text-sm font-semibold text-white"
            style={{ backgroundColor: accent }}
          >
            Unlock Wi-Fi
          </Link>
        </section>

        {sections.map((section) => (
          <section
            key={section.title}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs mb-4"
          >
            <h2 className="text-sm font-semibold text-slate-900 mb-2">
              {section.title}
            </h2>
            <p className="whitespace-pre-line text-sm text-slate-600 leading-relaxed">
              {section.body}
            </p>
          </section>
        ))}

        <div className="grid grid-cols-2 gap-3 mb-6">
          <Link
            href={`/w/${property.slug}/guide`}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            Local guide
          </Link>
          {canReview ? (
            <Link
              href={`/w/${property.slug}/review`}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
            >
              Leave a review
            </Link>
          ) : (
            <Link
              href={`/w/${property.slug}/repeat-stay`}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
            >
              Stay again
            </Link>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs text-center">
          <p className="text-sm font-semibold text-slate-900 mb-1">
            Want the same dates next year?
          </p>
          <p className="text-xs text-slate-500 mb-3">
            Send your dates to your host. No booking site needed.
          </p>
          <Link
            href={`/w/${property.slug}/repeat-stay`}
            className="inline-block rounded-xl px-4 py-2 text-sm font-semibold text-white"
            style={{ backgroundColor: accent }}
          >
            Book again
          </Link>
        </div>

        <p className="mt-8 text-center text-xs text-slate-500">
          <Link href="/" className="hover:text-slate-800">
            Powered by Roomkey
          </Link>
        </p>
      </div>
    </div>
  );
}
