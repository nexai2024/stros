import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { generateQrDataUrl } from "@/lib/qr";
import { resolveGuestUrl } from "@/lib/guest-url";
import { PrintButton } from "@/components/print-button";
import { BrandMark } from "@/components/brand";

export default async function WifiPrintSheetPage({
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

  const wifiPage = await db.orm.public.WifiPage.where({
    propertyId: property.id,
  }).first();
  if (!wifiPage) notFound();

  const captureUrl = await resolveGuestUrl(org, `/w/${property.slug}`);
  const qrDataUrl = await generateQrDataUrl(captureUrl);

  return (
    <div className="max-w-3xl">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff !important; }
          .sheet { border: none !important; box-shadow: none !important; padding: 0 !important; }
          .card { border: 1px dashed #71717a !important; box-shadow: none !important; }
        }
        @page { size: A5 portrait; margin: 8mm; }
      `}</style>

      <div className="no-print flex items-center justify-between mb-6 gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">QR print sheet</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            A5 sheet with four cards. Print, cut on the dotted lines, and put
            one in each room.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/wifi/${property.id}`}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            ← Wi-Fi page
          </Link>
          <PrintButton label="Print sheet" />
        </div>
      </div>

      <div className="sheet rounded-2xl border border-zinc-200 bg-white p-4">
        <div className="grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((index) => (
            <div
              key={index}
              className="card rounded-xl border border-dashed border-zinc-400 px-4 py-5 text-center break-inside-avoid"
            >
              <div className="mb-2 flex justify-center">
                <BrandMark className="h-7 w-7" />
              </div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                {property.name}
              </p>
              <p className="mt-1 text-base font-bold text-zinc-900">
                Get Wi-Fi here
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt={`QR code for ${property.name}`}
                width={132}
                height={132}
                className="mx-auto my-3"
              />
              <p className="text-[11px] text-zinc-600 leading-snug">
                Scan with your phone camera. Enter your email to see the
                password, local tips and checkout time.
              </p>
              <p className="mt-2 text-[9px] text-zinc-400 break-all">
                {captureUrl}
              </p>
            </div>
          ))}
        </div>
      </div>

      <p className="no-print mt-4 text-xs text-zinc-500">
        Tip: print on white card stock. In the print dialog, choose A5 paper and
        set margins to none for a bigger QR.
      </p>
    </div>
  );
}
