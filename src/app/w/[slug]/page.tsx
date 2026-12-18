import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import { WifiCaptureForm } from "@/components/wifi-capture-form";
import { BrandMark } from "@/components/brand";
import { guestBrandColor } from "@/lib/brand";
import { headers } from "next/headers";
import Link from "next/link";

export default async function WifiCapturePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const property = await db.orm.public.Property.where({
    slug,
  }).first();

  if (!property || !property.isActive) notFound();

  const wifiPage = await db.orm.public.WifiPage.where({
    propertyId: property.id,
  }).first();

  if (!wifiPage) notFound();

  const brandColor = guestBrandColor(wifiPage.brandColor);

  const org = await db.orm.public.Organization.where({
    id: property.organizationId,
  }).first();
  // White-label hosts hide the Roomkey name; everyone else shows it.
  const showPoweredBy = !org?.customDomain;

  const hostMember = await db.orm.public.Member.where({
    organizationId: property.organizationId,
  })
    .orderBy((m) => m.createdAt.asc())
    .first();
  const host = hostMember
    ? await db.orm.public.User.where({ id: hostMember.userId }).first()
    : null;

  // Log the scan
  const headerStore = await headers();
  const ip =
    headerStore.get("x-forwarded-for")?.split(",")[0].trim() ??
    headerStore.get("x-real-ip") ??
    null;
  const userAgent = headerStore.get("user-agent") ?? null;

  await db.orm.public.WifiScan.create({
    propertyId: property.id,
    guestId: null,
    ipAddress: ip,
    userAgent,
    converted: false,
  });

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100/80 text-slate-900 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-3xl border border-slate-200/90 bg-white p-7 shadow-xl shadow-slate-900/5">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="mb-4 flex items-center justify-center gap-2">
            <BrandMark className="h-7 w-7" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {property.name}
            </span>
          </div>
          <div
            className="inline-flex h-14 w-14 items-center justify-center rounded-2xl mb-4"
            style={{
              backgroundColor: `${brandColor}18`,
              color: brandColor,
            }}
          >
            <svg
              className="h-7 w-7"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8.288 15.038a5.25 5.25 0 017.424 0M5.106 11.856c3.807-3.808 9.98-3.808 13.788 0M1.924 8.674c5.565-5.565 14.587-5.565 20.152 0M12.53 18.22l-.53.53-.53-.53a.75.75 0 011.06 0z"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mb-2">
            {wifiPage.headlineText}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {wifiPage.bodyText}
          </p>
        </div>

        <div className="mb-6 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm text-slate-600">
          <div className="flex items-center justify-between text-xs">
            <span>
              <span className="font-semibold text-slate-900">Check-in</span>{" "}
              {property.checkInTime}
            </span>
            <span className="text-slate-300">|</span>
            <span>
              <span className="font-semibold text-slate-900">Check-out</span>{" "}
              {property.checkOutTime}
            </span>
          </div>
          {wifiPage.houseRules && (
            <p className="mt-2.5 whitespace-pre-line text-xs leading-relaxed text-slate-600">
              {wifiPage.houseRules}
            </p>
          )}
          <Link
            href={`/w/${property.slug}/guide`}
            className="mt-2.5 inline-block text-xs font-semibold hover:underline"
            style={{ color: brandColor }}
          >
            Open the full guest guide →
          </Link>
        </div>

        <WifiCaptureForm
          propertyId={property.id}
          propertySlug={property.slug}
          wifiPage={{
            id: wifiPage.id,
            ctaText: wifiPage.ctaText,
            consentText: wifiPage.consentText,
            brandColor,
          }}
          wifiSsid={property.wifiSsid ?? ""}
          wifiPassword={property.wifiPassword ?? ""}
          hostEmail={host?.email ?? null}
          bookingEnabled={
            (property.directBookingEnabled || wifiPage.directBookingEnabled) &&
            Boolean(property.nightlyRate)
          }
          depositPercent={property.depositPercent || wifiPage.depositPercent || 20}
        />
      </div>

      <p className="mt-6 text-center text-xs text-slate-500">
        Already stayed with us?{" "}
        <Link
          href={`/w/${property.slug}/repeat-stay`}
          className="font-medium text-slate-700 underline hover:text-slate-900"
        >
          Request a repeat stay
        </Link>
        {" · "}
        <Link
          href={`/w/${property.slug}/review`}
          className="font-medium text-slate-700 underline hover:text-slate-900"
        >
          Leave a review
        </Link>
      </p>

      {showPoweredBy && (
        <p className="mt-4 text-center text-[11px] text-slate-400">
          Powered by{" "}
          <Link href="/" className="font-semibold text-slate-500 hover:text-slate-700">
            Roomkey
          </Link>
        </p>
      )}
    </div>
  );
}
