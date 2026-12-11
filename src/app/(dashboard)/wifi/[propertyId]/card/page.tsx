import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { generateQrDataUrl } from "@/lib/qr";
import { PrintButton } from "@/components/print-button";

export default async function WifiCardPage({
  params,
}: {
  params: Promise<{ propertyId: string }>;
}) {
  const { propertyId } = await params;
  const { org } = await requireMembership();

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) notFound();

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const captureUrl = `${appUrl}/w/${property.slug}`;
  const qrDataUrl = await generateQrDataUrl(captureUrl);

  return (
    <div className="max-w-2xl">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff !important; }
          .print-card { border: 2px solid #18181b !important; box-shadow: none !important; }
        }
        @page { margin: 18mm; }
      `}</style>

      <div className="no-print flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Welcome card</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            Print this, fold it, and put it next to the router.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/wifi/${property.id}`}
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            Back
          </Link>
          <PrintButton />
        </div>
      </div>

      <div className="print-card rounded-2xl border-2 border-zinc-900 bg-white p-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
          Wi-Fi password
        </p>
        <h2 className="text-3xl font-bold text-zinc-900 mt-2 mb-1">
          {property.name}
        </h2>
        <p className="text-sm text-zinc-600 mb-6">
          Scan this card to get the password and our local tips.
        </p>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={qrDataUrl}
          alt={`QR code for ${property.name} Wi-Fi`}
          width={240}
          height={240}
          className="mx-auto rounded-lg"
        />

        <div className="mt-6 space-y-1 text-sm text-zinc-600">
          <p>
            No camera? Open{" "}
            <span className="font-mono text-zinc-900 break-all">{captureUrl}</span>
          </p>
          <p className="text-xs text-zinc-400">
            Check-in {property.checkInTime} · Check-out {property.checkOutTime}
          </p>
        </div>

        <div className="mt-6 border-t border-dashed border-zinc-300 pt-4 text-xs text-zinc-500">
          <p>
            The password is not in your booking message on purpose. Scan the QR
            so we can reach you with your stay details.
          </p>
        </div>
      </div>
    </div>
  );
}
