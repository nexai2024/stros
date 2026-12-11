"use client";

import { useState, useTransition } from "react";
import { captureGuestAction, type CaptureResult } from "@/app/w/[slug]/actions";

interface Props {
  propertyId: string;
  propertySlug: string;
  wifiPage: {
    id: string;
    ctaText: string;
    consentText: string;
    brandColor: string;
  };
  wifiSsid: string;
  wifiPassword: string;
  hostEmail: string | null;
  bookingEnabled: boolean;
  depositPercent: number;
}

export function WifiCaptureForm({
  propertyId,
  propertySlug,
  wifiPage,
  wifiSsid,
  wifiPassword,
  hostEmail,
  bookingEnabled,
  depositPercent,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<CaptureResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [consented, setConsented] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    formData.set("propertyId", propertyId);
    formData.set("wifiPageId", wifiPage.id);

    startTransition(async () => {
      const res = await captureGuestAction(formData);
      setResult(res);
    });
  }

  function copyPassword() {
    if (result?.wifiPassword) {
      navigator.clipboard.writeText(result.wifiPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (result?.success) {
    return (
      <div className="space-y-5">
        {/* Password reveal card */}
        <div
          className="rounded-2xl p-6 text-white text-center"
          style={{ backgroundColor: wifiPage.brandColor }}
        >
          <p className="text-sm font-medium opacity-80 mb-1">
            {result.wifiSsid ? `Network: ${result.wifiSsid}` : "Wi-Fi Password"}
          </p>
          <p className="text-3xl font-bold tracking-widest mb-4">
            {result.wifiPassword}
          </p>
          <button
            onClick={copyPassword}
            className="rounded-xl bg-white/20 hover:bg-white/30 px-6 py-2.5 text-sm font-semibold transition-colors"
          >
            {copied ? "✓ Copied!" : "Copy Password"}
          </button>
        </div>

        {/* iOS Wi-Fi deep link */}
        <a
          href={`https://wi-fi.app/join?ssid=${encodeURIComponent(result.wifiSsid ?? "")}&password=${encodeURIComponent(result.wifiPassword ?? "")}`}
          className="block rounded-xl border border-zinc-200 px-4 py-3 text-center text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
        >
          📱 Connect automatically on iPhone
        </a>

        {/* Guidebook — every stay gets local tips, not just the password */}
        <a
          href={`/w/${propertySlug}/guide`}
          className="block rounded-xl border border-zinc-200 px-4 py-3 text-center text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
        >
          🗺️ Check-in, house rules & local tips
        </a>

        <a
          href={`/w/${propertySlug}/review`}
          className="block rounded-xl border border-zinc-200 px-4 py-3 text-center text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
        >
          ⭐ Leave a review before you go
        </a>

        {/* Rebooking CTA — never a dead end */}
        {result.rebookingMode === "direct_link" && result.rebookingUrl && (
          <a
            href={result.rebookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full rounded-xl px-4 py-3 text-center text-sm font-semibold text-white transition-colors"
            style={{ backgroundColor: wifiPage.brandColor }}
          >
            {result.rebookingLabel ?? "Book Again & Save"}
          </a>
        )}

        {bookingEnabled && (
          <a
            href={`/w/${propertySlug}/book`}
            className="block w-full rounded-xl px-4 py-3 text-center text-sm font-semibold text-white transition-colors"
            style={{ backgroundColor: wifiPage.brandColor }}
          >
            Book direct — {depositPercent}% deposit
          </a>
        )}

        {result.wantsInquiry && (
          <a
            href={`/w/${propertySlug}/repeat-stay`}
            className="block w-full rounded-xl border-2 px-4 py-3 text-center text-sm font-semibold transition-colors"
            style={{ borderColor: wifiPage.brandColor, color: wifiPage.brandColor }}
          >
            {result.rebookingLabel ?? "Book Again & Save"}
          </a>
        )}

        <div className="space-y-2 text-center">
          <p className="text-xs text-zinc-400 leading-relaxed">
            Tip: tap Share → Add to Home Screen to keep this page handy.
          </p>
          <a
            href={`mailto:${hostEmail ?? ""}?subject=${encodeURIComponent("Wi-Fi help")}`}
            className="text-xs text-zinc-500 underline hover:text-zinc-700"
          >
            Trouble connecting? Message the host
          </a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Honeypot: hidden from people, filled by bots */}
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input name="website" type="text" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">
          First name
        </label>
        <input
          name="firstName"
          type="text"
          autoComplete="given-name"
          className="w-full rounded-xl border border-zinc-200 px-4 py-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">
          Email address *
        </label>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          className="w-full rounded-xl border border-zinc-200 px-4 py-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">
          Phone <span className="text-zinc-400 font-normal">(optional)</span>
        </label>
        <input
          name="phone"
          type="tel"
          autoComplete="tel"
          className="w-full rounded-xl border border-zinc-200 px-4 py-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          required
          checked={consented}
          onChange={(e) => setConsented(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-zinc-300 accent-blue-600"
        />
        <span className="text-xs text-zinc-500 leading-relaxed">
          {wifiPage.consentText}
        </span>
      </label>

      {result && !result.success && result.error && (
        <p className="text-sm text-red-600">{result.error}</p>
      )}

      <button
        type="submit"
        disabled={isPending || !consented}
        className="w-full rounded-xl py-3.5 text-sm font-semibold text-white transition-colors disabled:opacity-60"
        style={{ backgroundColor: wifiPage.brandColor }}
      >
        {isPending ? "Just a moment…" : wifiPage.ctaText}
      </button>
    </form>
  );
}
