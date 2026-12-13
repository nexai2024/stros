import Link from "next/link";
import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";

export default async function WelcomeTourPage() {
  const { org } = await requireMembership();

  const properties = await db.orm.public.Property.where({
    organizationId: org.id,
  })
    .orderBy((p) => p.createdAt.asc())
    .all();

  const first = properties[0];
  const total = properties.length;
  const qrDone = properties.filter((p) => p.setupQrPrintedAt).length;
  const passwordDone = properties.filter((p) => p.setupPasswordRemovedAt).length;

  const steps = [
    {
      title: "Add a property and its Wi-Fi details",
      body: "Give the property a name, then add the network name (SSID) and the password. One property is enough to start.",
      done: total > 0,
      progress: total > 0 ? `${total} added` : "Not added",
      href: total > 0 ? "/properties" : "/properties/new",
      cta: total > 0 ? "Manage properties" : "Add a property",
    },
    {
      title: "Print the QR card and put it in the unit",
      body: "Print the card on white paper and put it next to the router or on the kitchen counter. Guests scan it to get online.",
      done: total > 0 && qrDone === total,
      progress: `${qrDone} of ${total || 1} printed`,
      href: first ? `/wifi/${first.id}/card` : "/properties/new",
      cta: "Open the QR card",
    },
    {
      title: "Remove the Wi-Fi password from your OTA message",
      body: "This is the step that decides if guests scan or bypass. If the password is still in the message, guests skip the QR.",
      done: total > 0 && passwordDone === total,
      progress: `${passwordDone} of ${total || 1} done`,
      href: first ? `/wifi/${first.id}` : "/properties/new",
      cta: "Get the message template",
    },
  ];

  const doneCount = steps.filter((step) => step.done).length;
  const percent = Math.round((doneCount / steps.length) * 100);

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
          Start here
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          Set up Roomkey in three steps
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          About five minutes. No router changes and no hardware.
        </p>
      </div>

      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-semibold text-slate-900">
            {doneCount} of {steps.length} done
          </span>
          <span className="text-slate-500">{percent}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-blue-600 transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <ol className="space-y-4">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className={`rounded-2xl border p-5 ${
              step.done
                ? "border-emerald-200 bg-emerald-50/50"
                : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex items-start gap-4">
              <span
                className={`flex h-9 w-9 flex-none items-center justify-center rounded-full text-sm font-bold ${
                  step.done
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-900 text-white"
                }`}
              >
                {step.done ? "✓" : index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold text-slate-900">{step.title}</h2>
                  <span className="text-xs font-medium text-slate-500">
                    {step.progress}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {step.body}
                </p>
                <Link
                  href={step.href}
                  className="mt-3 inline-block text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                >
                  {step.cta} →
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 text-center">
        <h2 className="font-semibold text-slate-900">Ready to print</h2>
        <p className="mx-auto mt-1 mb-4 max-w-sm text-sm text-slate-500">
          The card is A6 size. Print it, frame it, or tape it to the wall.
        </p>
        <Link
          href={first ? `/wifi/${first.id}/card` : "/properties/new"}
          className="inline-block rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 transition-colors"
        >
          {first ? "Open the printable QR card" : "Add your first property"}
        </Link>
        <div className="mt-4">
          <Link
            href="/dashboard"
            className="text-xs font-semibold text-slate-500 hover:text-slate-700 hover:underline"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
