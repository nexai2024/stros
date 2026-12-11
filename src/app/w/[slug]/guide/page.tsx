import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";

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

  const tips = (wifiPage.localTips ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const context = {
    checkInTime: property.checkInTime,
    checkOutTime: property.checkOutTime,
    wifiSsid: property.wifiSsid,
  };

  const sections = [
    {
      title: "Check-in",
      body: `${wifiPage.checkInInfo ?? ""}${
        wifiPage.checkInInfo ? "\n\n" : ""
      }Check-in is from ${context.checkInTime}.`,
    },
    {
      title: "Wi-Fi",
      body: `${context.wifiSsid ? `Network: ${context.wifiSsid}.\n` : ""}Get the password on the Wi-Fi page. It takes 20 seconds.`,
    },
    wifiPage.houseRules ? { title: "House rules", body: wifiPage.houseRules } : null,
    wifiPage.tvInfo ? { title: "TV & streaming", body: wifiPage.tvInfo } : null,
    {
      title: "Checkout",
      body: `${wifiPage.checkOutInfo ?? ""}${
        wifiPage.checkOutInfo ? "\n\n" : ""
      }Checkout is by ${context.checkOutTime}.`,
    },
  ].filter((s): s is { title: string; body: string } => s !== null);

  return (
    <div
      className="min-h-screen flex flex-col items-center px-4 py-10"
      style={{ fontFamily: "system-ui, sans-serif" }}
    >
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div
            className="inline-flex h-14 w-14 items-center justify-center rounded-2xl text-2xl mb-4"
            style={{ backgroundColor: `${wifiPage.brandColor}20` }}
          >
            🗺️
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 mb-2">
            Your guide to {property.name}
          </h1>
          <p className="text-sm text-zinc-500 leading-relaxed">
            Check-in, house rules and our favorite local spots. Bookmark this
            page for your stay.
          </p>
        </div>

        <div className="space-y-4">
          {sections.map((section) => (
            <section
              key={section.title}
              className="rounded-2xl border border-zinc-200 bg-white p-5"
            >
              <h2 className="text-sm font-semibold text-zinc-900 mb-2">
                {section.title}
              </h2>
              <p className="whitespace-pre-line text-sm text-zinc-600 leading-relaxed">
                {section.body}
              </p>
            </section>
          ))}

          <section className="rounded-2xl border border-zinc-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-zinc-900 mb-2">
              Local tips
            </h2>
            {tips.length > 0 ? (
              <ul className="space-y-2">
                {tips.map((tip, index) => (
                  <li
                    key={`${index}-${tip}`}
                    className="text-sm text-zinc-600 leading-relaxed"
                  >
                    • {tip}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-400">
                Your host has not added local tips yet. Ask them for their
                favorite spots.
              </p>
            )}
          </section>
        </div>

        <div className="mt-8 space-y-2 text-center text-xs text-zinc-400">
          <p>
            <Link
              href={`/w/${property.slug}`}
              className="underline hover:text-zinc-600"
            >
              Back to the Wi-Fi page
            </Link>
          </p>
          <p>
            <Link
              href={`/w/${property.slug}/repeat-stay`}
              className="underline hover:text-zinc-600"
            >
              Request a repeat stay
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
