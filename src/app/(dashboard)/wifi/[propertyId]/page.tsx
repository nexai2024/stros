import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { generateQrDataUrl } from "@/lib/qr";
import { resolveOrgGuestBaseUrl } from "@/lib/guest-url";
import { CopyButton } from "@/components/copy-button";
import { SubmitButton } from "@/components/submit-button";
import {
  updateWifiPageAction,
  toggleSetupStepAction,
  togglePropertyActiveAction,
  sendTestEmailAction,
} from "./actions";

export default async function WifiManagePage({
  params,
  searchParams,
}: {
  params: Promise<{ propertyId: string }>;
  searchParams: Promise<{ test?: string }>;
}) {
  const { propertyId } = await params;
  const { test } = await searchParams;
  const { org } = await requireManager();

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();

  if (!property) notFound();

  const wifiPage = await db.orm.public.WifiPage.where({
    propertyId: property.id,
  }).first();

  if (!wifiPage) notFound();

  const baseOrigin = await resolveOrgGuestBaseUrl(org);
  const captureUrl = `${baseOrigin}/w/${property.slug}`;
  const inquiryUrl = `${baseOrigin}/w/${property.slug}/repeat-stay`;
  const welcomeUrl = `${baseOrigin}/w/${property.slug}/welcome`;
  const guideUrl = `${baseOrigin}/w/${property.slug}/guide`;
  const bookingUrl = `${baseOrigin}/book/${property.slug}`;
  const qrDataUrl = await generateQrDataUrl(captureUrl);

  const [scanTotals, conversionTotals] = await Promise.all([
    db.orm.public.WifiScan.where({ propertyId: property.id }).aggregate((a) => ({
      count: a.count(),
    })),
    db.orm.public.WifiScan.where({
      propertyId: property.id,
      converted: true,
    }).aggregate((a) => ({ count: a.count() })),
  ]);

  const totalScans = scanTotals.count;
  const conversions = conversionTotals.count;

  const checkInMessage = `Hi [guest name], welcome to ${property.name}!

Check-in: ${property.checkInTime} | Check-out: ${property.checkOutTime}

To get the Wi-Fi password, scan the QR card by the router: ${captureUrl}

It takes 20 seconds, and the same card has our local tips.`;

  const steps = [
    {
      key: "qr_printed",
      title: "Print the QR and put it where guests look for Wi-Fi",
      body: "On the router, the fridge, or the kitchen counter. A QR on a phone case or router sticker is enough.",
      done: !!property.setupQrPrintedAt,
      doneLabel: "QR is printed and in place",
    },
    {
      key: "password_removed",
      title: "Remove the Wi-Fi password from your OTA messages",
      body: "While the password is in your Airbnb/VRBO check-in message, guests skip the QR. Delete it from the message, the house manual and the router sticker.",
      done: !!property.setupPasswordRemovedAt,
      doneLabel: "Password removed from check-in message",
    },
  ];

  const setupDone = steps.filter((s) => s.done).length;

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-zinc-900 mb-1">
        Wi-Fi Capture — {property.name}
      </h1>
      <p className="text-sm text-zinc-500 mb-2">
        Customize the guest page, print the QR, and make the QR the primary way
        to get online
      </p>

      {org.customDomain && (
        <p className="mb-6 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-800">
          White-label domain is on: guest links use <strong>{org.customDomain}</strong>.
          Change it in Settings.
        </p>
      )}

      <div className="mb-8 flex flex-wrap items-center gap-3">
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
            property.isActive
              ? "bg-green-50 text-green-700"
              : "bg-amber-50 text-amber-700"
          }`}
        >
          {property.isActive ? "Guest page live" : "Guest page paused"}
        </span>
        <form action={togglePropertyActiveAction}>
          <input type="hidden" name="propertyId" value={property.id} />
          <input
            type="hidden"
            name="active"
            value={property.isActive ? "false" : "true"}
          />
          <SubmitButton
            pendingText="Updating…"
            loadingMessage="Updating guest page…"
            successMessage="Guest page updated."
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            {property.isActive ? "Pause guest page" : "Resume guest page"}
          </SubmitButton>
        </form>
        <p className="text-xs text-zinc-400">
          {property.isActive
            ? "Paused pages return 404 and hold all automated email."
            : "Resume to accept guests and turn sequences back on."}
        </p>
      </div>

      {test === "sent" && (
        <p className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Test email sent to you. Check your inbox.
        </p>
      )}
      {test === "failed" && (
        <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          The test email did not send. Check RESEND_API_KEY and
          RESEND_FROM_EMAIL in Sites → Secrets.
        </p>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: "Total Scans", value: totalScans },
          { label: "Emails Captured", value: conversions },
          {
            label: "Conversion",
            value:
              totalScans > 0
                ? `${Math.round((conversions / totalScans) * 100)}%`
                : "—",
          },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-zinc-200 bg-white p-4 text-center"
          >
            <p className="text-2xl font-bold text-zinc-900">{s.value}</p>
            <p className="text-xs text-zinc-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Setup coaching */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 mb-6">
        <div className="flex items-start justify-between gap-4 mb-1">
          <h2 className="font-semibold text-zinc-900">
            Get guests to use the QR
          </h2>
          <span className="rounded-full bg-white border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-amber-700">
            {setupDone} of 2 done
          </span>
        </div>
        <p className="text-sm text-amber-800 mb-4">
          A QR only works when it is the easiest way to get online. These two
          steps decide if guests scan or bypass.
        </p>

        <ul className="space-y-3">
          {steps.map((step, i) => (
            <li key={step.key} className="rounded-xl bg-white border border-amber-100 p-4">
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-bold ${
                    step.done
                      ? "bg-green-100 text-green-700"
                      : "bg-zinc-100 text-zinc-500"
                  }`}
                >
                  {step.done ? "✓" : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-zinc-900">{step.title}</p>
                  <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                    {step.body}
                  </p>
                  <form action={toggleSetupStepAction} className="mt-2">
                    <input type="hidden" name="propertyId" value={property.id} />
                    <input type="hidden" name="step" value={step.key} />
                    <input type="hidden" name="done" value={step.done ? "false" : "true"} />
                    <SubmitButton
                      pendingText="Saving…"
                      loadingMessage="Saving setup step…"
                      successMessage="Setup step updated."
                      className={`text-xs font-medium underline ${
                        step.done ? "text-zinc-500" : "text-blue-700"
                      }`}
                    >
                      {step.done ? `Undo: ${step.doneLabel}` : `Mark done: ${step.doneLabel}`}
                    </SubmitButton>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-4">
          <p className="text-xs font-medium text-amber-900 mb-1">
            Check-in message you can paste into Airbnb or VRBO
          </p>
          <pre className="whitespace-pre-wrap rounded-xl bg-white border border-amber-100 p-3 text-xs text-zinc-700 leading-relaxed">
{checkInMessage}
          </pre>
          <p className="mt-2 text-xs text-amber-800">
            Delete the Wi-Fi password from the message above. Do not add it as
            an image of the router label.
          </p>
        </div>
      </div>

      {property.marketType === "urban" && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 mb-6">
          <p className="text-sm font-medium text-zinc-900 mb-1">
            Market fit: urban listing
          </p>
          <p className="text-xs text-zinc-500 leading-relaxed">
            One-off city stays rarely rebook. Expect low repeat rates here.
            Add a drive-to property (cabin, coastal, lake, ski) to see the full
            rebooking loop work.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* QR Code */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 flex flex-col items-center">
          <h2 className="font-semibold text-zinc-900 mb-4 self-start">
            Your QR Code
          </h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt="Wi-Fi capture QR code"
            width={200}
            height={200}
            className="rounded-lg"
          />
          <p className="text-xs text-zinc-400 mt-3 text-center break-all">
            {captureUrl}
          </p>
          <a
            href={qrDataUrl}
            download={`wifi-qr-${property.slug}.png`}
            className="mt-4 w-full rounded-lg bg-blue-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            Download QR PNG
          </a>
          <div className="mt-2 flex w-full items-center gap-2">
            <input
              readOnly
              value={captureUrl}
              className="min-w-0 flex-1 rounded-lg border border-zinc-200 px-2 py-1.5 text-xs text-zinc-500"
            />
            <CopyButton text={captureUrl} label="Copy link" />
          </div>

          {/* Digital welcome card: send it in the check-in message. */}
          <div className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left">
            <p className="text-xs font-semibold text-slate-800">
              Digital welcome card
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
              Check-in time, house rules and the guide in one link. It does not
              show the Wi-Fi password.
            </p>
            <div className="mt-2 flex w-full items-center gap-2">
              <input
                readOnly
                value={welcomeUrl}
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-500"
              />
              <CopyButton text={welcomeUrl} label="Copy" />
            </div>
            <a
              href={welcomeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-xs font-semibold text-blue-600 hover:underline"
            >
              Open the welcome card ↗
            </a>
          </div>
          <form action={sendTestEmailAction} className="mt-2 w-full">
            <input type="hidden" name="propertyId" value={property.id} />
            <SubmitButton
              pendingText="Sending…"
              loadingMessage="Sending test email…"
              successMessage="Test email sent."
              className="w-full rounded-lg border border-zinc-200 px-4 py-2 text-center text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
            >
              Send test email to me
            </SubmitButton>
          </form>
          <Link
            href={`/w/${property.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 w-full rounded-lg border border-zinc-200 px-4 py-2 text-center text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            Preview Guest Page ↗
          </Link>
          <Link
            href={`/w/${property.slug}/repeat-stay`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 w-full rounded-lg border border-zinc-200 px-4 py-2 text-center text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            Preview Repeat-Stay Page ↗
          </Link>
          <Link
            href={`/wifi/${property.id}/card`}
            className="mt-2 w-full rounded-lg border border-zinc-200 px-4 py-2 text-center text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            Print welcome card ↗
          </Link>
          <Link
            href={`/wifi/${property.id}/sheet`}
            className="mt-2 w-full rounded-lg border border-zinc-200 px-4 py-2 text-center text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            Print A5 sheet of 4 cards ↗
          </Link>
          {wifiPage.directBookingEnabled && (
            <Link
              href={bookingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 w-full rounded-lg border border-zinc-200 px-4 py-2 text-center text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
            >
              Preview direct booking page ↗
            </Link>
          )}
          <Link
            href={guideUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 text-center text-xs text-zinc-500 underline hover:text-zinc-700"
          >
            Preview guest guide ↔
          </Link>
        </div>

        {/* Page settings */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-6">
          <h2 className="font-semibold text-zinc-900 mb-4">Page Settings</h2>
          <form action={updateWifiPageAction} className="space-y-4">
            <input type="hidden" name="wifiPageId" value={wifiPage.id} />

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Headline
              </label>
              <input
                name="headlineText"
                defaultValue={wifiPage.headlineText}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Body text
              </label>
              <textarea
                name="bodyText"
                defaultValue={wifiPage.bodyText}
                rows={3}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                CTA button text
              </label>
              <input
                name="ctaText"
                defaultValue={wifiPage.ctaText}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Brand color
              </label>
              <div className="flex items-center gap-2">
                <input
                  name="brandColor"
                  type="color"
                  defaultValue={wifiPage.brandColor}
                  className="h-9 w-16 rounded border border-zinc-300 cursor-pointer"
                />
                <span className="text-xs text-zinc-400">{wifiPage.brandColor}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Rebooking CTA
              </label>
              <select
                name="rebookingMode"
                defaultValue={wifiPage.rebookingMode}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="inquiry_form">
                  Built-in repeat-stay request (no booking site needed)
                </option>
                <option value="direct_link">Link to my direct booking site</option>
              </select>
              <p className="mt-1 text-xs text-zinc-400">
                The built-in page takes dates and emails you so you can send a
                Stripe, Venmo or Zelle link. It works on day one.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Direct booking URL
              </label>
              <input
                name="rebookingUrl"
                type="url"
                defaultValue={wifiPage.rebookingUrl ?? ""}
                placeholder="Only needed for direct-link mode"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                CTA label
              </label>
              <input
                name="rebookingLabel"
                defaultValue={wifiPage.rebookingLabel}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Local tips (guidebook)
              </label>
              <textarea
                name="localTips"
                defaultValue={wifiPage.localTips ?? ""}
                rows={5}
                placeholder={
                  "One tip per line:\nBest coffee: Harbor Cafe, 5 min walk\nBeach access: turn right at the stop sign\nTrash pickup: Tuesday morning"
                }
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
              />
              <p className="mt-1 text-xs text-zinc-400">
                Shown after the password reveal and on the public guide page.
                Each line becomes a bullet.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 p-3 space-y-3">
              <p className="text-xs font-medium text-zinc-700">
                Guest page content (the QR page is all a guest needs)
              </p>

              <div>
                <label className="block text-xs text-zinc-500 mb-1">
                  Check-in info
                </label>
                <textarea
                  name="checkInInfo"
                  defaultValue={wifiPage.checkInInfo ?? ""}
                  rows={2}
                  placeholder="Park in the driveway. Keypad code is 4482."
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-500 mb-1">
                  House rules
                </label>
                <textarea
                  name="houseRules"
                  defaultValue={wifiPage.houseRules ?? ""}
                  rows={2}
                  placeholder="No smoking. Quiet after 10pm. Dogs welcome."
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-500 mb-1">
                  TV & streaming
                </label>
                <textarea
                  name="tvInfo"
                  defaultValue={wifiPage.tvInfo ?? ""}
                  rows={2}
                  placeholder="Smart TV in the living room. Press Home, then Netflix."
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-500 mb-1">
                  Checkout info
                </label>
                <textarea
                  name="checkOutInfo"
                  defaultValue={wifiPage.checkOutInfo ?? ""}
                  rows={2}
                  placeholder="Leave keys on the counter. Start the dishwasher."
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-500 mb-1">
                  Public review page URL
                </label>
                <input
                  name="reviewUrl"
                  type="url"
                  defaultValue={wifiPage.reviewUrl ?? ""}
                  placeholder="https://g.page/r/your-listing/review"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <p className="mt-1 text-xs text-zinc-400">
                  Guests who rate 4 or 5 stars go here. Lower ratings come to
                  you as a private message.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-500 mb-1">
                  Return-guest discount (%)
                </label>
                <input
                  name="discountPercent"
                  type="number"
                  min={0}
                  max={50}
                  defaultValue={wifiPage.discountPercent}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-500 mb-1">
                  Booking deposit (%)
                </label>
                <input
                  name="depositPercent"
                  type="number"
                  min={5}
                  max={100}
                  defaultValue={wifiPage.depositPercent}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 p-3">
              <label className="flex items-center gap-2 text-xs font-medium text-zinc-700">
                <input
                  type="checkbox"
                  name="directBookingEnabled"
                  defaultChecked={wifiPage.directBookingEnabled}
                  className="h-4 w-4 rounded border-zinc-300 accent-blue-600"
                />
                Turn on the direct booking page
              </label>
              <p className="mt-1 text-xs text-zinc-400">
                Guests pick free dates and pay a deposit. Needs a nightly rate on
                the property and a Stripe key. Without Stripe the guest sends a
                request instead.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 p-3">
              <p className="text-xs font-medium text-zinc-700 mb-2">
                Email timing (days after checkout)
              </p>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-xs text-zinc-500">
                  Thank-you
                  <input
                    name="seqThankYouDays"
                    type="number"
                    min={0}
                    max={30}
                    defaultValue={wifiPage.seqThankYouDays}
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-2 py-1 text-sm"
                  />
                </label>
                <label className="text-xs text-zinc-500">
                  First rebook
                  <input
                    name="seqRebook1Days"
                    type="number"
                    min={30}
                    max={365}
                    defaultValue={wifiPage.seqRebook1Days}
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-2 py-1 text-sm"
                  />
                </label>
                <label className="text-xs text-zinc-500">
                  Second rebook
                  <input
                    name="seqRebook2Days"
                    type="number"
                    min={120}
                    max={730}
                    defaultValue={wifiPage.seqRebook2Days}
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-2 py-1 text-sm"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 p-3">
              <label className="flex items-center gap-2 text-xs font-medium text-zinc-700">
                <input
                  type="checkbox"
                  name="reviewRequestEnabled"
                  defaultChecked={wifiPage.reviewRequestEnabled}
                  className="h-4 w-4 rounded border-zinc-300 accent-blue-600"
                />
                Send a review request after checkout
              </label>
              <div className="mt-2 flex items-center gap-2">
                <label className="text-xs text-zinc-500">Send</label>
                <input
                  name="seqReviewDays"
                  type="number"
                  min={0}
                  max={60}
                  defaultValue={wifiPage.seqReviewDays}
                  className="w-16 rounded-lg border border-zinc-300 px-2 py-1 text-sm"
                />
                <span className="text-xs text-zinc-500">days after checkout</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Pre-Arrival, Mid-Stay &amp; Custom Sequence Copy
              </p>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  name="preArrivalEnabled"
                  defaultChecked={wifiPage.preArrivalEnabled}
                  className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                />
                Send 48-hour pre-arrival check-in &amp; door code email
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  name="midStayPulseEnabled"
                  defaultChecked={wifiPage.midStayPulseEnabled}
                  className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                />
                Send morning-after &ldquo;Is everything 5-star?&rdquo; pulse check
              </label>

              <p className="text-[11px] text-slate-500">
                Optional custom email copy (supports{" "}
                <span className="font-mono">{"{{firstName}}"}</span>,{" "}
                <span className="font-mono">{"{{propertyName}}"}</span>,{" "}
                <span className="font-mono">{"{{discountPercent}}"}</span>):
              </p>

              <div className="grid grid-cols-1 gap-2">
                <input
                  name="seqThankYouSubject"
                  defaultValue={wifiPage.seqThankYouSubject ?? ""}
                  placeholder="Thank-you subject (optional)"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <textarea
                  name="seqThankYouBody"
                  rows={2}
                  defaultValue={wifiPage.seqThankYouBody ?? ""}
                  placeholder="Thank-you body (optional)..."
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  name="seqRebook1Subject"
                  defaultValue={wifiPage.seqRebook1Subject ?? ""}
                  placeholder="6-month return offer subject (optional)"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <textarea
                  name="seqRebook1Body"
                  rows={2}
                  defaultValue={wifiPage.seqRebook1Body ?? ""}
                  placeholder="6-month return offer body (optional)..."
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Printable QR Card Theme
                </label>
                <select
                  name="cardTemplate"
                  defaultValue={wifiPage.cardTemplate}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  <option value="modern">Modern</option>
                  <option value="cabin">Rustic Cabin</option>
                  <option value="coastal">Coastal</option>
                  <option value="minimal">Minimal</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Structured Guidebook Cards (JSON array — category, title, details, mapsUrl, phone, imageUrl)
                </label>
                <textarea
                  name="guideItemsJson"
                  rows={3}
                  defaultValue={wifiPage.guideItemsJson ?? ""}
                  placeholder={'[{"category":"Coffee","title":"Pine Roasters","details":"Best latte in town","mapsUrl":"https://maps.google.com/?q=Pine+Roasters","phone":"555-0100"}]'}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <p className="text-xs text-zinc-400 break-all">
                Repeat-stay page: {inquiryUrl}
              </p>
              <CopyButton
                text={checkInMessage}
                label="Copy check-in message"
                className="mt-2 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              />
            </div>

            <SubmitButton
              pendingText="Saving…"
              loadingMessage="Saving Wi-Fi page changes…"
              successMessage="Wi-Fi page changes saved."
              className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
            >
              Save Changes
            </SubmitButton>
          </form>
        </div>
      </div>
    </div>
  );
}
