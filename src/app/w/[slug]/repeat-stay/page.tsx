import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { RepeatStayForm } from "@/components/repeat-stay-form";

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

  const minDate = new Date().toISOString().slice(0, 10);

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-10"
      style={{ fontFamily: "system-ui, sans-serif" }}
    >
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div
            className="inline-flex h-14 w-14 items-center justify-center rounded-2xl text-2xl mb-4"
            style={{ backgroundColor: `${wifiPage.brandColor}20` }}
          >
            🏡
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
          brandColor={wifiPage.brandColor}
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
      </div>
    </div>
  );
}
