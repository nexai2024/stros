import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { RepeatStayForm } from "@/components/repeat-stay-form";
import { BrandMark } from "@/components/brand";
import { guestBrandColor } from "@/lib/brand";

export default async function RepeatStayPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ name?: string; email?: string; phone?: string }>;
}) {
  const { slug } = await params;
  const { name, email, phone } = await searchParams;

  const property = await db.orm.public.Property.where({ slug }).first();
  if (!property || !property.isActive) notFound();

  const wifiPage = await db.orm.public.WifiPage.where({
    propertyId: property.id,
  }).first();
  if (!wifiPage) notFound();

  const brandColor = guestBrandColor(wifiPage.brandColor);

  const org = await db.orm.public.Organization.where({
    id: property.organizationId,
  }).first();
  const showPoweredBy = !org?.customDomain;

  const minDate = new Date().toISOString().slice(0, 10);

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-10"
      style={{ fontFamily: "system-ui, sans-serif" }}
    >
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="mb-4 flex items-center justify-center gap-2">
            <BrandMark className="h-7 w-7" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {property.name}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 mb-2">
            Come back to {property.name}
          </h1>
          <p className="text-sm text-zinc-500 leading-relaxed">
            Pick your dates and the host will reply with availability and a
            payment link. Past guests get priority.
          </p>
        </div>

        <RepeatStayForm
          propertyId={property.id}
          propertyName={property.name}
          brandColor={brandColor}
          checkInTime={property.checkInTime}
          checkOutTime={property.checkOutTime}
          minDate={minDate}
          discountPercent={wifiPage.discountPercent}
          defaultName={name ?? ""}
          defaultEmail={email ?? ""}
          defaultPhone={phone ?? ""}
        />

        <p className="mt-8 text-center text-xs text-zinc-400">
          <Link
            href={`/w/${property.slug}`}
            className="underline hover:text-zinc-600"
          >
            Need the Wi-Fi password?
          </Link>
        </p>

        {showPoweredBy && (
          <p className="mt-4 text-center text-[11px] text-slate-400">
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
  );
}
