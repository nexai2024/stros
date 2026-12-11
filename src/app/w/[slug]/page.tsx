import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import { WifiCaptureForm } from "@/components/wifi-capture-form";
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
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-10"
      style={{ fontFamily: "system-ui, sans-serif" }}
    >
      <div className="w-full max-w-sm">
        {/* Header */}
        <div className="text-center mb-8">
          <div
            className="inline-flex h-14 w-14 items-center justify-center rounded-2xl text-2xl mb-4"
            style={{ backgroundColor: `${wifiPage.brandColor}20` }}
          >
            📶
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 mb-2">
            {wifiPage.headlineText}
          </h1>
          <p className="text-sm text-zinc-500 leading-relaxed">
            {wifiPage.bodyText}
          </p>
        </div>

        <div className="mb-6 rounded-2xl border border-zinc-200 bg-white p-4 text-sm text-zinc-600">
          <p>
            <span className="font-medium text-zinc-900">Check-in</span>{" "}
            {property.checkInTime}
            <span className="mx-2 text-zinc-300">|</span>
            <span className="font-medium text-zinc-900">Check-out</span>{" "}
            {property.checkOutTime}
          </p>
          {wifiPage.houseRules && (
            <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-zinc-500">
              {wifiPage.houseRules}
            </p>
          )}
          <Link
            href={`/w/${property.slug}/guide`}
            className="mt-2 inline-block text-xs font-medium underline"
            style={{ color: wifiPage.brandColor }}
          >
            Open the full guest guide
          </Link>
        </div>

        <WifiCaptureForm
          propertyId={property.id}
          propertySlug={property.slug}
          wifiPage={{
            id: wifiPage.id,
            ctaText: wifiPage.ctaText,
            consentText: wifiPage.consentText,
            brandColor: wifiPage.brandColor,
          }}
          wifiSsid={property.wifiSsid ?? ""}
          wifiPassword={property.wifiPassword ?? ""}
          hostEmail={host?.email ?? null}
          bookingEnabled={
            wifiPage.directBookingEnabled && Boolean(property.nightlyRate)
          }
          depositPercent={wifiPage.depositPercent}
        />

        <p className="mt-8 text-center text-xs text-zinc-400">
          Already stayed with us?{" "}
          <Link
            href={`/w/${property.slug}/repeat-stay`}
            className="underline hover:text-zinc-600"
          >
            Request a repeat stay
          </Link>
          {" · "}
          <Link
            href={`/w/${property.slug}/review`}
            className="underline hover:text-zinc-600"
          >
            Leave a review
          </Link>
        </p>
      </div>
    </div>
  );
}
