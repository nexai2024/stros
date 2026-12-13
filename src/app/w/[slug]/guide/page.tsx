import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { BrandMark } from "@/components/brand";

interface GuideItem {
  category?: string;
  title: string;
  details?: string;
  mapsUrl?: string;
  phone?: string;
  imageUrl?: string;
}

function parseGuideItems(raw: string | null): GuideItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is GuideItem =>
        Boolean(i) && typeof i === "object" && typeof i.title === "string"
    );
  } catch {
    return [];
  }
}

export default async function GuidePage({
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

  const org = await db.orm.public.Organization.where({
    id: property.organizationId,
  }).first();
  const showPoweredBy = !org?.customDomain;

  const tips = (wifiPage.localTips ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const structuredItems = parseGuideItems(wifiPage.guideItemsJson);

  const sections = [
    {
      title: "Check-in",
      body: `${wifiPage.checkInInfo ?? ""}${
        wifiPage.checkInInfo ? "\n\n" : ""
      }Check-in is from ${property.checkInTime}.`,
    },
    {
      title: "Wi-Fi",
      body: `${property.wifiSsid ? `Network: ${property.wifiSsid}.\n` : ""}Get the password on the Wi-Fi page. It takes 20 seconds.`,
    },
    wifiPage.houseRules ? { title: "House rules", body: wifiPage.houseRules } : null,
    wifiPage.tvInfo ? { title: "TV & streaming", body: wifiPage.tvInfo } : null,
    {
      title: "Checkout",
      body: `${wifiPage.checkOutInfo ?? ""}${
        wifiPage.checkOutInfo ? "\n\n" : ""
      }Checkout is by ${property.checkOutTime}.`,
    },
  ].filter((s): s is { title: string; body: string } => s !== null);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100/80 text-slate-900 flex flex-col items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="mb-4 flex items-center justify-center gap-2">
            <BrandMark className="h-7 w-7" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {property.name}
            </span>
          </div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Guest Guidebook
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mb-2">
            Your guide to {property.name}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Check-in, house rules, and our favorite local spots. Bookmark this
            page for your stay.
          </p>
        </div>

        <div className="space-y-4">
          {sections.map((section) => (
            <section
              key={section.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="text-sm font-semibold text-slate-900 mb-2">
                {section.title}
              </h2>
              <p className="whitespace-pre-line text-sm text-slate-600 leading-relaxed">
                {section.body}
              </p>
            </section>
          ))}

          {/* Rich Structured Guidebook Cards */}
          {structuredItems.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 px-1">
                Featured Local Spots &amp; Instructions
              </h2>
              {structuredItems.map((item, idx) => (
                <div
                  key={`${item.title}-${idx}`}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2"
                >
                  {item.imageUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-36 object-cover rounded-xl"
                    />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    {item.category && (
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                        {item.category}
                      </span>
                    )}
                  </div>
                  {item.details && (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.details}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-3 pt-1 text-xs font-semibold">
                    {item.mapsUrl && (
                      <a
                        href={item.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        Open in Google Maps →
                      </a>
                    )}
                    {item.phone && (
                      <a
                        href={`tel:${item.phone}`}
                        className="text-slate-700 hover:underline"
                      >
                        Call {item.phone}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </section>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900 mb-2">
              Local tips
            </h2>
            {tips.length > 0 ? (
              <ul className="space-y-2">
                {tips.map((tip, index) => (
                  <li
                    key={`${index}-${tip}`}
                    className="text-sm text-slate-600 leading-relaxed"
                  >
                    • {tip}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-400">
                Your host has not added local tips yet.
              </p>
            )}
          </section>
        </div>

        <div className="mt-8 space-y-2 text-center text-xs text-slate-500">
          <p>
            <Link
              href={`/w/${property.slug}`}
              className="underline hover:text-slate-800"
            >
              Back to the Wi-Fi page
            </Link>
          </p>
          <p>
            <Link
              href={`/w/${property.slug}/repeat-stay`}
              className="underline hover:text-slate-800"
            >
              Request a repeat stay
            </Link>
          </p>
          {showPoweredBy && (
            <p className="text-[11px] text-slate-400">
              Powered by{" "}
              <Link
                href="/"
                className="font-semibold text-slate-500 hover:text-slate-700"
              >
                Roomkey
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
