"use client";

import { useState, useTransition } from "react";
import { submitRepeatStayAction,
  type RepeatStayResult,
} from "@/app/w/[slug]/repeat-stay/actions";
import { useToast } from "./toast-provider";

interface Props {
  propertyId: string;
  propertyName: string;
  brandColor: string;
  checkInTime: string;
  checkOutTime: string;
  minDate: string;
  discountPercent: number;
  defaultName?: string;
  defaultEmail?: string;
  defaultPhone?: string;
}

const inputClass =
  "w-full rounded-xl border border-zinc-200 px-4 py-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

export function RepeatStayForm({
  propertyId,
  propertyName,
  brandColor,
  checkInTime,
  checkOutTime,
  minDate,
  discountPercent,
  defaultName = "",
  defaultEmail = "",
  defaultPhone = "",
}: Props) {
  const [isPending, startTransition] = useTransition();
  const { pushToast, updateToast } = useToast();
  const [result, setResult] = useState<RepeatStayResult | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.set("propertyId", propertyId);

    const toastId = pushToast({
      kind: "loading",
      message: "Sending your request…",
    });
    startTransition(async () => {
      try {
        const res = await submitRepeatStayAction(formData);
        setResult(res);
        if (res.success) {
          updateToast(toastId, {
            kind: "success",
            message: res.datesTaken ? "Request saved. The host is notified." : "Request sent to the host.",
          });
        } else {
          updateToast(toastId, {
            kind: "error",
            message: res.error ?? "Could not send your request. Try again.",
          });
        }
      } catch {
        updateToast(toastId, {
          kind: "error",
          message: "Could not send your request. Try again.",
        });
      }
    });
  }

  if (result?.success && result.datesTaken) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
          <p className="text-3xl mb-2">📅</p>
          <h2 className="text-lg font-bold text-zinc-900 mb-2">
            Those dates are taken
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
            We saved your request for {propertyName} and the host will email you
            if it frees up. Other homes in the same family may be open:
          </p>
        </div>

        {result.alternatives && result.alternatives.length > 0 ? (
          <div className="space-y-2">
            {result.alternatives.map((alt) => (
              <a
                key={alt.slug}
                href={`/w/${alt.slug}/repeat-stay`}
                className="block rounded-xl border-2 px-4 py-3 text-center text-sm font-semibold"
                style={{ borderColor: brandColor, color: brandColor }}
              >
                Try {alt.name}
              </a>
            ))}
          </div>
        ) : (
          <p className="text-center text-xs text-zinc-400">
            The host has no other homes listed. Ask them for other dates.
          </p>
        )}
      </div>
    );
  }

  if (result?.success) {
    return (
      <div
        className="rounded-2xl p-6 text-white text-center"
        style={{ backgroundColor: brandColor }}
      >
        <p className="text-3xl mb-2">🎉</p>
        <h2 className="text-lg font-bold mb-2">Request sent</h2>
        <p className="text-sm opacity-90 leading-relaxed">
          We got your dates for {propertyName}. The host will reply by email
          with availability and a payment link.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {discountPercent > 0 && (
        <p
          className="rounded-xl px-4 py-2 text-center text-xs font-medium"
          style={{ backgroundColor: `${brandColor}15`, color: brandColor }}
        >
          Returning guests save {discountPercent}% on the nightly rate.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            Check-in
          </label>
          <input
            name="checkIn"
            type="date"
            min={minDate}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            Check-out
          </label>
          <input
            name="checkOut"
            type="date"
            min={minDate}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">
          Guests
        </label>
        <input
          name="guests"
          type="number"
          min={1}
          max={16}
          defaultValue={2}
          className={inputClass}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">
          Your name *
        </label>
        <input
          name="name"
          type="text"
          required
          defaultValue={defaultName}
          autoComplete="name"
          className={inputClass}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">
          Email *
        </label>
        <input
          name="email"
          type="email"
          required
          defaultValue={defaultEmail}
          autoComplete="email"
          className={inputClass}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">
          Phone <span className="text-zinc-400 font-normal">(optional)</span>
        </label>
        <input
          name="phone"
          type="tel"
          defaultValue={defaultPhone}
          autoComplete="tel"
          className={inputClass}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">
          Anything we should know?{" "}
          <span className="text-zinc-400 font-normal">(optional)</span>
        </label>
        <textarea
          name="message"
          rows={3}
          placeholder="Same group as last time, celebrating a birthday…"
          className={`${inputClass} resize-none`}
        />
      </div>

      {result && !result.success && (
        <p className="text-sm text-red-600">{result.error}</p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl py-3.5 text-sm font-semibold text-white transition-colors disabled:opacity-60"
        style={{ backgroundColor: brandColor }}
      >
        {isPending ? "Sending…" : "Request these dates"}
      </button>

      <p className="text-xs text-zinc-400 text-center leading-relaxed">
        No payment now. The host replies with availability and a secure payment
        link. Check-in {checkInTime}, check-out {checkOutTime}.
      </p>
    </form>
  );
}
