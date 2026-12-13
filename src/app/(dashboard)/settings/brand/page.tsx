import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { BrandLockup, BrandMark } from "@/components/brand";

const DOWNLOADS = [
  {
    label: "Logo mark (transparent PNG)",
    file: BRAND.mark,
    note: "Use on white or light backgrounds.",
  },
  {
    label: "Logo mark, white (transparent PNG)",
    file: BRAND.markDark,
    note: "Use on navy or photo backgrounds.",
  },
  {
    label: "Logo with wordmark (transparent PNG)",
    file: BRAND.lockup,
    note: "Main logo for pages, cards and print.",
  },
  {
    label: "Logo with wordmark, white (transparent PNG)",
    file: BRAND.lockupDark,
    note: "For dark banners and email headers.",
  },
  {
    label: "Social share card (1200 × 630 PNG)",
    file: BRAND.social,
    note: "For link previews on social sites.",
  },
  {
    label: "Browser tab icon (180 × 180 PNG)",
    file: "/icon.png",
    note: "Favicon and app icon.",
  },
];

const SWATCHES = [
  { name: "Navy", hex: BRAND.navy, use: "Text, header bars, print borders." },
  { name: "Coral", hex: BRAND.coral, use: "One call to action per screen." },
  { name: "Slate", hex: BRAND.slate, use: "Body text on light pages." },
  { name: "Cream", hex: BRAND.cream, use: "Soft page backgrounds." },
];

export default async function BrandPage() {
  await requireOwner();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link
          href="/settings"
          className="text-xs font-semibold text-blue-600 hover:underline"
        >
          ← Back to Settings
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Brand and logos</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          The logo, colours and rules for guest pages, cards and emails.
        </p>
      </div>

      {/* Logos */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Logos</h2>
        <p className="mb-4 text-sm text-slate-500">
          Download a file and use it as it is. Do not redraw it.
        </p>

        <div className="mb-5 flex flex-wrap items-center gap-6 rounded-xl bg-slate-50 p-5">
          <BrandMark className="h-12 w-12" />
          <BrandLockup className="h-16" />
          <div className="rounded-lg bg-slate-900 p-4">
            <BrandMark tone="dark" className="h-12 w-12" />
          </div>
          <div className="rounded-lg bg-slate-900 p-4">
            <BrandLockup tone="dark" className="h-12" />
          </div>
        </div>

        <ul className="divide-y divide-slate-100">
          {DOWNLOADS.map((item) => (
            <li
              key={item.file}
              className="flex items-center justify-between gap-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">{item.label}</p>
                <p className="text-xs text-slate-500">{item.note}</p>
              </div>
              <a
                href={item.file}
                download
                className="flex-none rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Download
              </a>
            </li>
          ))}
        </ul>
      </div>

      {/* Colours */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Colours</h2>
        <p className="mb-4 text-sm text-slate-500">
          Use navy for most of the page. Use coral for one action.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SWATCHES.map((swatch) => (
            <div
              key={swatch.hex}
              className="flex items-center gap-3 rounded-xl border border-slate-200 p-3"
            >
              <span
                className="h-10 w-10 flex-none rounded-lg border border-slate-200"
                style={{ backgroundColor: swatch.hex }}
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  {swatch.name}{" "}
                  <span className="font-mono text-xs font-normal text-slate-500">
                    {swatch.hex}
                  </span>
                </p>
                <p className="text-xs text-slate-500">{swatch.use}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-600">
          Type: <span className="font-semibold text-slate-900">{BRAND.font}</span>{" "}
          for every page. Headings are bold. Body text is 14 to 16 pixels.
        </p>
      </div>

      {/* Rules */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            Space and size
          </h2>
          <ul className="space-y-2 text-sm text-slate-600">
            <li>
              Keep clear space around the mark. The space must be equal to the
              height of the house roof.
            </li>
            <li>Minimum mark size: 24 pixels on screen.</li>
            <li>Never stretch, tilt or crop the logo.</li>
            <li>Never put the navy mark on a dark photo. Use the white mark.</li>
            <li>Keep the wordmark as one word: ROOMKEY.</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            Do and do not
          </h2>
          <ul className="space-y-2 text-sm">
            <li className="flex gap-2 text-emerald-800">
              <span className="font-bold">✓</span>
              Use a copy of a file from this page.
            </li>
            <li className="flex gap-2 text-emerald-800">
              <span className="font-bold">✓</span>
              Put the mark on the white card, the guest page and the email head.
            </li>
            <li className="flex gap-2 text-red-700">
              <span className="font-bold">✕</span>
              Add a shadow, glow or outline to the logo.
            </li>
            <li className="flex gap-2 text-red-700">
              <span className="font-bold">✕</span>
              Change the coral colour or the weight of the type.
            </li>
            <li className="flex gap-2 text-red-700">
              <span className="font-bold">✕</span>
              Place the navy mark on a navy or busy photo.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
