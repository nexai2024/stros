import Link from "next/link";

interface ChecklistProperty {
  id: string;
  name: string;
  marketType: string;
  setupQrPrintedAt: Date | null;
  setupPasswordRemovedAt: Date | null;
}

interface Props {
  properties: ChecklistProperty[];
  hasInquiryCta: boolean;
}

export function SetupChecklist({ properties, hasInquiryCta }: Props) {
  const total = properties.length;
  const qrDone = properties.filter((p) => p.setupQrPrintedAt).length;
  const passwordDone = properties.filter((p) => p.setupPasswordRemovedAt).length;
  const urbanCount = properties.filter((p) => p.marketType === "urban").length;

  const steps = [
    {
      title: "Add a property and its Wi-Fi details",
      body: "Name, network and password. One property is enough to start.",
      done: total > 0,
      progress: total > 0 ? "Added" : "Not added",
      href: total > 0 ? "/properties" : "/properties/new",
      cta: total > 0 ? "Manage properties" : "Add property",
    },
    {
      title: "Print the QR and put it in the unit",
      body: "Guests scan the code to get online. Without the card, they call you for the password.",
      done: total > 0 && qrDone === total,
      progress: `${qrDone} of ${total || 1}`,
      href: properties[0] ? `/wifi/${properties[0].id}` : "/properties/new",
      cta: "Open QR code",
    },
    {
      title: "Remove the Wi-Fi password from your OTA message",
      body: "This is the step that decides if guests scan or bypass. The QR must be the only way to get the password.",
      done: total > 0 && passwordDone === total,
      progress: `${passwordDone} of ${total || 1}`,
      href: properties[0] ? `/wifi/${properties[0].id}` : "/properties/new",
      cta: "Get the message template",
    },
    {
      title: "Turn on repeat-stay requests",
      body: "Guests without a booking site still get a page that takes dates and emails you.",
      done: hasInquiryCta,
      progress: hasInquiryCta ? "On" : "Off",
      href: properties[0] ? `/wifi/${properties[0].id}` : "/properties/new",
      cta: "Set the CTA",
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 mb-8">
      <div className="flex items-start justify-between gap-4 mb-1">
        <div>
          <h2 className="font-semibold text-zinc-900">Setup checklist</h2>
          <p className="text-sm text-zinc-500 mt-0.5">
            A QR works only when it is the easiest way to get online.
          </p>
        </div>
        <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600">
          {doneCount} of {steps.length}
        </span>
      </div>

      <ul className="mt-4 divide-y divide-zinc-100">
        {steps.map((step, i) => (
          <li key={step.title} className="py-3 flex items-start gap-3">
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
              <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed">
                {step.body}
              </p>
            </div>
            <div className="text-right flex-none">
              <p className="text-xs text-zinc-400 mb-1">{step.progress}</p>
              <Link
                href={step.href}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                {step.cta}
              </Link>
            </div>
          </li>
        ))}
      </ul>

      {urbanCount > 0 && (
        <p className="mt-4 rounded-xl bg-amber-50 border border-amber-100 p-3 text-xs text-amber-800 leading-relaxed">
          {urbanCount === 1 ? "One property is" : `${urbanCount} properties are`}{" "}
          marked as urban. Repeat bookings are rare there. The loop works best
          on drive-to stays: cabins, coastal, lake and ski homes.
        </p>
      )}
    </div>
  );
}
