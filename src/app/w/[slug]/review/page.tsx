import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { SubmitButton } from "@/components/submit-button";
import { guestBrandColor } from "@/lib/brand";
import { submitReviewAction } from "./actions";

export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ thanks?: string; rating?: string; error?: string }>;
}) {
  const { slug } = await params;
  const { thanks, rating, error } = await searchParams;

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

  const inputClass =
    "w-full rounded-xl border border-zinc-200 px-4 py-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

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
            How was your stay at {property.name}?
          </h1>
          <p className="text-sm text-zinc-500 leading-relaxed">
            Your answer helps the host. It takes 10 seconds.
          </p>
        </div>

        {thanks === "public" && (
          <div className="rounded-2xl p-6 text-white text-center" style={{ backgroundColor: brandColor }}>
            <p className="text-3xl mb-2">🙌</p>
            <h2 className="text-lg font-bold mb-2">Thank you!</h2>
            <p className="text-sm opacity-90 leading-relaxed">
              {wifiPage.reviewUrl
                ? "You are going to the review page."
                : "The host will send you the review link."}
            </p>
          </div>
        )}

        {thanks === "private" && (
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center">
            <p className="text-3xl mb-2">🙏</p>
            <h2 className="text-lg font-bold text-zinc-900 mb-2">
              Thank you for telling us
            </h2>
            <p className="text-sm text-zinc-500 leading-relaxed">
              Your message goes to the host only. It helps them fix the issue
              before the next guest arrives.
            </p>
          </div>
        )}

        {!thanks && (
          <form action={submitReviewAction} className="space-y-4">
            <input type="hidden" name="slug" value={property.slug} />

            {error === "rating" && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                Pick a star rating first.
              </p>
            )}

            <div className="rounded-2xl border border-zinc-200 bg-white p-4">
              <p className="text-sm font-medium text-zinc-700 mb-3">
                Your rating
              </p>
              <div className="flex justify-between gap-2">
                {[1, 2, 3, 4, 5].map((value) => (
                  <label
                    key={value}
                    className="flex flex-1 cursor-pointer flex-col items-center rounded-xl border border-zinc-200 py-2 text-sm hover:bg-zinc-50 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50"
                  >
                    <input
                      type="radio"
                      name="rating"
                      value={value}
                      required
                      className="mb-1 h-3 w-3 accent-blue-600"
                    />
                    <span className="text-lg">{value}</span>
                  </label>
                ))}
              </div>
              {rating && <p className="mt-2 text-xs text-zinc-400">You picked {rating} stars.</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                What could be better?{" "}
                <span className="text-zinc-400 font-normal">(optional)</span>
              </label>
              <textarea
                name="message"
                rows={4}
                className={`${inputClass} resize-none`}
                placeholder="Tell the host what you liked or what went wrong."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Email{" "}
                <span className="text-zinc-400 font-normal">(optional)</span>
              </label>
              <input
                name="email"
                type="email"
                autoComplete="email"
                className={inputClass}
              />
            </div>

            <SubmitButton
              pendingText="Sending…"
              loadingMessage="Sending your answer…"
              successMessage={null}
              className="w-full rounded-xl py-3.5 text-sm font-semibold text-white transition-colors"
              style={{ backgroundColor: brandColor }}
            >
              Send my answer
            </SubmitButton>
          </form>
        )}

        <p className="mt-8 text-center text-xs text-zinc-400">
          <Link
            href={`/w/${property.slug}`}
            className="underline hover:text-zinc-600"
          >
            Back to the Wi-Fi page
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
