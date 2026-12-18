"use client";

import { useState, useTransition } from "react";
import { BRAND, guestBrandColor } from "@/lib/brand";
import { SubmitButton } from "./submit-button";
import { useToast } from "./toast-provider";
import {
  buyUpsellAction,
  captureGuestAction,
  guestCheckInStatusAction,
  type CaptureResult,
} from "@/app/w/[slug]/actions";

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
  hostEmail,
  bookingEnabled,
  depositPercent,
}: Props) {
  // One source for the guest colour: the brand navy unless the host picked one.
  const brandColor = guestBrandColor(wifiPage.brandColor);

  const [isPending, startTransition] = useTransition();
  const { pushToast, updateToast } = useToast();
  const [result, setResult] = useState<CaptureResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [consented, setConsented] = useState(false);
  const [stayStatusMsg, setStayStatusMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    formData.set("propertyId", propertyId);
    formData.set("wifiPageId", wifiPage.id);

    const toastId = pushToast({
      kind: "loading",
      message: "Checking your details…",
    });
    startTransition(async () => {
      try {
        const res = await captureGuestAction(formData);
        setResult(res);
        if (res.success) {
          updateToast(toastId, { kind: "success", message: "Wi-Fi unlocked." });
        } else {
          updateToast(toastId, {
            kind: "error",
            message: res.error ?? "Could not unlock Wi-Fi. Try again.",
          });
        }
      } catch {
        updateToast(toastId, {
          kind: "error",
          message: "Something went wrong. Try again.",
        });
      }
    });
  }

  function copyPassword() {
    if (result?.wifiPassword) {
      navigator.clipboard.writeText(result.wifiPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function saveStatus(fd: FormData, status: "arrived" | "checked_out") {
    fd.set("propertyId", propertyId);
    fd.set("email", result?.guestEmail ?? "");
    fd.set("status", status);
    const toastId = pushToast({
      kind: "loading",
      message:
        status === "checked_out" ? "Saving checkout…" : "Saving check-in…",
    });
    startTransition(async () => {
      try {
        const res = await guestCheckInStatusAction(fd);
        if (!res.ok) {
          updateToast(toastId, {
            kind: "error",
            message: "Could not save your update. Try again.",
          });
          return;
        }
        updateToast(toastId, {
          kind: "success",
          message:
            status === "checked_out"
              ? "Checkout saved. Safe travels!"
              : "Check-in saved. The host is notified.",
        });
        setStayStatusMsg(
          status === "checked_out"
            ? "Thanks for letting us know — safe travels!"
            : "Host notified that you arrived safely. Enjoy your stay!"
        );
      } catch {
        updateToast(toastId, {
          kind: "error",
          message: "Could not save your update. Try again.",
        });
      }
    });
  }

  function handleCheckIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    saveStatus(new FormData(e.currentTarget), "arrived");
  }

  function sendCheckout() {
    saveStatus(new FormData(), "checked_out");
  }

  if (result?.success) {
    return (
      <div className="space-y-4">
        {/* Password reveal card */}
        <div
          className="rounded-2xl p-6 text-white text-center shadow-md"
          style={{ backgroundColor: brandColor }}
        >
          <span
            aria-hidden="true"
            className="mx-auto mb-3 block h-1 w-10 rounded-full"
            style={{ backgroundColor: BRAND.coral }}
          />
          <p className="text-xs font-semibold uppercase tracking-wider text-white/80 mb-1">
            {result.wifiSsid ? `Network: ${result.wifiSsid}` : "Wi-Fi Password"}
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-bold tracking-widest mb-4 break-all">
            {result.wifiPassword}
          </p>
          <button
            type="button"
            onClick={copyPassword}
            className="rounded-xl bg-white/20 hover:bg-white/30 px-6 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            {copied ? "✓ Copied!" : "Copy Password"}
          </button>
        </div>

        {/* Native Wi-Fi QR for instant tap/scan on another device */}
        {result.nativeWifiQr && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={result.nativeWifiQr}
              alt="Direct Wi-Fi QR"
              width={64}
              height={64}
              className="rounded-lg border border-slate-200 bg-white"
            />
            <div className="text-xs text-slate-600">
              <p className="font-semibold text-slate-900">
                Connecting another phone?
              </p>
              <p className="mt-0.5">
                Scan this QR with any camera to join Wi-Fi automatically.
              </p>
            </div>
          </div>
        )}

        {/* Guest Check-In Form */}
        <form
          onSubmit={handleCheckIn}
          className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3"
        >
          <div>
            <p className="text-xs font-semibold text-slate-700">
              Guest check-in
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Tell the host when you plan to arrive and how many cars you have.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-[11px] font-medium text-slate-600">
              Arrival time
              <input
                name="arrivalTime"
                type="time"
                required
                disabled={isPending}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
            <label className="block text-[11px] font-medium text-slate-600">
              Number of cars
              <input
                name="carCount"
                type="number"
                min={0}
                max={20}
                required
                defaultValue={1}
                disabled={isPending}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
          >
            {isPending ? "Saving check-in…" : "We've arrived — check in"}
          </button>
          <button
            type="button"
            onClick={sendCheckout}
            disabled={isPending}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
          >
            We&apos;ve checked out
          </button>
          {stayStatusMsg && (
            <p className="text-xs font-medium text-emerald-700">
              {stayStatusMsg}
            </p>
          )}
        </form>

        {/* In-Stay Upsells */}
        {result.upsells && result.upsells.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Upgrade your stay
            </p>
            {result.upsells.map((u) => (
              <form
                key={u.id}
                action={buyUpsellAction}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <input type="hidden" name="upsellId" value={u.id} />
                <input type="hidden" name="slug" value={propertySlug} />
                <input
                  type="hidden"
                  name="guestEmail"
                  value={result.guestEmail ?? ""}
                />
                <input
                  type="hidden"
                  name="guestName"
                  value={result.guestName ?? ""}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {u.title}
                  </p>
                  {u.description && (
                    <p className="text-xs text-slate-500">{u.description}</p>
                  )}
                </div>
                <SubmitButton
                  pendingText="Opening…"
                  loadingMessage="Opening secure checkout…"
                  successMessage={null}
                  className="flex-none rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: brandColor }}
                >
                  ${(u.price / 100).toFixed(0)}
                </SubmitButton>
              </form>
            ))}
          </div>
        )}

        {/* iOS Wi-Fi deep link */}
        <a
          href={`https://wi-fi.app/join?ssid=${encodeURIComponent(result.wifiSsid ?? "")}&password=${encodeURIComponent(result.wifiPassword ?? "")}`}
          className="block rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          Connect automatically on iPhone
        </a>

        {/* Guidebook */}
        <a
          href={`/w/${propertySlug}/guide`}
          className="block rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          Check-in, house rules &amp; local tips
        </a>

        <a
          href={`/w/${propertySlug}/review`}
          className="block rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          Leave a review before you go
        </a>

        {/* Rebooking CTA */}
        {result.rebookingMode === "direct_link" && result.rebookingUrl && (
          <a
            href={result.rebookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full rounded-xl px-4 py-3 text-center text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
            style={{ backgroundColor: brandColor }}
          >
            {result.rebookingLabel ?? "Book Again & Save"}
          </a>
        )}

        {bookingEnabled && (
          <a
            href={`/w/${propertySlug}/book`}
            className="block w-full rounded-xl px-4 py-3 text-center text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
            style={{ backgroundColor: brandColor }}
          >
            Book direct — {depositPercent}% deposit
          </a>
        )}

        {result.wantsInquiry && (
          <a
            href={`/w/${propertySlug}/repeat-stay`}
            className="block w-full rounded-xl border-2 bg-white px-4 py-3 text-center text-sm font-semibold transition-colors hover:bg-slate-50"
            style={{
              borderColor: brandColor,
              color: brandColor,
            }}
          >
            {result.rebookingLabel ?? "Book Again & Save"}
          </a>
        )}

        <div className="space-y-2 pt-1 text-center">
          <p className="text-xs text-slate-500 leading-relaxed">
            Tip: tap Share → Add to Home Screen to keep this page handy.
          </p>
          <a
            href={`mailto:${hostEmail ?? ""}?subject=${encodeURIComponent("Wi-Fi help")}`}
            className="text-xs font-medium text-slate-600 underline hover:text-slate-900"
          >
            Trouble connecting? Message the host
          </a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input name="website" type="text" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          First name
        </label>
        <input
          name="firstName"
          type="text"
          autoComplete="given-name"
          placeholder="Alex"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Email address *
        </label>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Phone <span className="text-slate-400 font-normal">(optional)</span>
        </label>
        <input
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="(555) 123-4567"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
      </div>

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          required
          checked={consented}
          onChange={(e) => setConsented(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-slate-300"
          style={{ accentColor: BRAND.coral }}
        />
        <span className="text-xs text-slate-600 leading-relaxed">
          {wifiPage.consentText}
        </span>
      </label>

      {result && !result.success && result.error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {result.error}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending || !consented}
        className="w-full rounded-xl py-3.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-50"
        style={{ backgroundColor: brandColor }}
      >
        {isPending ? "Just a moment…" : wifiPage.ctaText}
      </button>
    </form>
  );
}
