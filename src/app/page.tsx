import Link from "next/link";

function CheckIcon({ className = "h-4 w-4 text-blue-600" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-bold text-white shadow-sm shadow-blue-600/20">
              S
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900">
              STR OS
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#how" className="hover:text-slate-900 transition-colors">
              How it works
            </a>
            <a href="#compare" className="hover:text-slate-900 transition-colors">
              Compare
            </a>
            <a href="#pricing" className="hover:text-slate-900 transition-colors">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 transition-colors"
            >
              Start free
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-slate-50 via-white to-white px-6 pt-16 pb-20 sm:pt-24 sm:pb-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-96 bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.10),_transparent_65%)]"
        />
        <div className="relative z-10 mx-auto max-w-5xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 text-center lg:text-left">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50/90 px-3.5 py-1.5 text-xs font-semibold text-blue-700">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                For 1–5 property hosts in drive-to markets
              </div>

              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-950 leading-[1.1] mb-5">
                Turn Airbnb guests into{" "}
                <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                  direct repeat guests
                </span>
              </h1>

              <p className="text-lg text-slate-600 max-w-xl mx-auto lg:mx-0 mb-3 leading-relaxed">
                Guests scan a QR code at your place, enter their email, and
                instantly get the Wi-Fi password. You keep the direct contact.
              </p>
              <p className="text-sm text-slate-500 mb-8">
                No router hardware. No UniFi. Two-minute setup on the Wi-Fi you
                already have.
              </p>

              <div className="flex flex-col sm:flex-row gap-3.5 justify-center lg:justify-start">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-7 py-3.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-all"
                >
                  Start free — no card needed
                </Link>
                <a
                  href="#how"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-7 py-3.5 text-sm font-semibold text-slate-700 shadow-xs hover:bg-slate-50 hover:border-slate-300 transition-all"
                >
                  See how it works
                </a>
              </div>
            </div>

            {/* Visual Guest Flow Preview */}
            <div className="lg:col-span-5">
              <div className="mx-auto max-w-sm rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-900/5">
                <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.288 15.038a5.25 5.25 0 017.424 0M5.106 11.856c3.807-3.808 9.98-3.808 13.788 0M1.924 8.674c5.565-5.565 14.587-5.565 20.152 0M12.53 18.22l-.53.53-.53-.53a.75.75 0 011.06 0z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Pine Ridge Cabin</p>
                      <p className="text-xs text-slate-500">Guest Wi-Fi Portal</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    Instant unlock
                  </span>
                </div>

                <div className="space-y-3 mb-5">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Guest Email
                    </p>
                    <p className="text-sm font-medium text-slate-800 mt-0.5">
                      alex.morgan@gmail.com
                    </p>
                  </div>
                  <div className="rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 p-4 text-center text-white shadow-sm">
                    <p className="text-xs font-medium text-blue-100">
                      Network: PineRidge_5G
                    </p>
                    <p className="mt-1 font-mono text-lg font-bold tracking-widest">
                      LAKEVIEW2026
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-slate-600">
                    Consent logged & follow-up scheduled
                  </span>
                  <span className="font-semibold text-emerald-600">Saved ✓</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The pain */}
      <section className="px-6 py-16 bg-slate-50 border-b border-slate-200/80">
        <div className="mx-auto max-w-4xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 mb-2">
            Why it matters
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-3">
            Airbnb hides the guest email on purpose
          </h2>
          <p className="text-slate-600 max-w-2xl mb-8 leading-relaxed">
            Guests message you through a masked relay address, so you cannot
            build a repeat list. A guest who books direct next time saves you
            the OTA fee — and saves them the service fee.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {[
              {
                value: "14–16%",
                label: "OTA fee you avoid on every direct repeat stay",
              },
              {
                value: "$1,000",
                label: "One typical weekend or mid-size repeat stay",
              },
              {
                value: "$150",
                label: "Saved on that single stay — covers a full year of STR OS",
              },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <p className="text-3xl font-bold tracking-tight text-blue-600">
                  {s.value}
                </p>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="px-6 py-20 bg-white">
        <div className="mx-auto max-w-4xl">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 mb-2">
              Simple workflow
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Three steps, no hardware
            </h2>
          </div>

          <ol className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              {
                title: "Print the QR card",
                body: "Download your branded QR card, frame it, and place it by the router or on the kitchen counter.",
              },
              {
                title: "Guest scans and enters email",
                body: "The Wi-Fi password appears immediately on their phone, along with a clear consent notice.",
              },
              {
                title: "You keep the contact",
                body: "Send a thank-you note after checkout, then seasonal return offers linking to a hosted request page.",
              },
            ].map((s, i) => (
              <li
                key={s.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-sm font-bold text-white mb-4 shadow-xs">
                  {i + 1}
                </span>
                <h3 className="font-semibold text-slate-900 mb-1.5">{s.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{s.body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50/90 p-5 sm:p-6">
            <p className="text-sm font-semibold text-amber-950 mb-1">
              The QR works only when it is the easiest way in
            </p>
            <p className="text-sm text-amber-900/90 leading-relaxed">
              We coach you to remove the Wi-Fi password from your Airbnb and
              VRBO check-in messages. If the password is still in the message,
              guests skip the QR.
            </p>
          </div>
        </div>
      </section>

      {/* Dead-end fix */}
      <section className="px-6 py-16 bg-slate-50 border-y border-slate-200/80">
        <div className="mx-auto max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 mb-2">
              Zero PMS required
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-3">
              No booking site? No problem.
            </h2>
            <p className="text-slate-600 leading-relaxed">
              Every return offer opens a hosted page that collects dates and
              guest count, then emails you. Reply with a Stripe invoice, Venmo,
              or Zelle link. The loop closes on day one — no OwnerRez, Lodgify,
              or Hospitable account needed.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <p className="text-sm font-semibold text-slate-900 mb-4">
              Automated follow-up sequence
            </p>
            <ul className="space-y-3 text-sm text-slate-700">
              {[
                "Thank-you email the day after checkout",
                "Seasonal return offer 6 months later",
                "Friendly reminder 10 months later",
                "Every link opens a hosted date-request page",
                "Consent logged automatically for every capture",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckIcon className="h-3.5 w-3.5" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Who it is for */}
      <section className="px-6 py-20 bg-white">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-8">
            Built for drive-to stays
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6">
              <p className="text-sm font-semibold text-emerald-950 mb-3">
                A great fit
              </p>
              <ul className="text-sm text-emerald-900 space-y-2">
                {[
                  "Cabins, lake houses, coastal and ski homes",
                  "Families and groups who come back each year",
                  "1–5 properties, no PMS or a light PMS",
                  "Hosts who want repeat guests, not another complex platform",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckIcon className="h-4 w-4 mt-0.5 flex-none text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <p className="text-sm font-semibold text-slate-900 mb-3">
                Not a fit yet
              </p>
              <ul className="text-sm text-slate-600 space-y-2">
                {[
                  "Downtown apartments for one-off wedding or work stays",
                  "Hosts who need a full PMS or channel manager",
                  "Hosts who want a guidebook builder first",
                  "Large portfolios that require hardware Wi-Fi capture",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-slate-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison */}
      <section id="compare" className="px-6 py-16 bg-slate-50 border-y border-slate-200/80">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-6">
            Why not the others?
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80">
                  <th className="text-left px-5 py-3.5 font-semibold text-slate-700">
                    Tool
                  </th>
                  <th className="text-left px-5 py-3.5 font-semibold text-slate-700">
                    What it does
                  </th>
                  <th className="text-left px-5 py-3.5 font-semibold text-blue-700">
                    Our difference
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  {
                    tool: "StayFi",
                    does: "Hardware captive portal, needs UniFi or shipped access points",
                    diff: "No hardware, no router config, two-minute setup, lower price",
                  },
                  {
                    tool: "Touch Stay / Hostfully",
                    does: "Digital guidebooks, some email capture",
                    diff: "Focused on the automated repeat-booking loop, not a guidebook builder",
                  },
                  {
                    tool: "Hospitable / OwnerRez",
                    does: "Full PMS plus direct booking sites",
                    diff: "Works alongside any PMS, or none, with an iCal feed and a QR",
                  },
                ].map((r) => (
                  <tr key={r.tool} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-4 font-semibold text-slate-900 whitespace-nowrap">
                      {r.tool}
                    </td>
                    <td className="px-5 py-4 text-slate-600">{r.does}</td>
                    <td className="px-5 py-4 font-medium text-slate-800">{r.diff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="px-6 py-20 bg-white">
        <div className="mx-auto max-w-md text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 mb-2">
            Transparent pricing
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-2">
            Simple price
          </h2>
          <p className="text-sm text-slate-500 mb-8">
            One repeat stay covers the year. Cancel any time.
          </p>

          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-left shadow-lg shadow-slate-900/5 ring-1 ring-blue-600/10">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-600">Starter</p>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                Free to start
              </span>
            </div>
            <p className="mt-3 mb-1 flex items-baseline gap-1">
              <span className="text-4xl font-bold tracking-tight text-slate-950">
                $19
              </span>
              <span className="text-sm font-medium text-slate-500">
                / month
              </span>
            </p>
            <p className="text-sm text-slate-500 mb-6">Up to 3 properties</p>

            <ul className="space-y-3 text-sm text-slate-700 mb-6">
              {[
                "QR Wi-Fi capture with your branding",
                "Guest database with consent logged",
                "Three-step automated return sequence",
                "Hosted repeat-stay request page",
                "iCal stay import & occupancy calendar",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <CheckIcon className="h-4 w-4 flex-none text-blue-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <p className="text-xs text-slate-500 mb-6">
              More properties? $9 per property per month. No hardware cost, ever.
            </p>

            <Link
              href="/register"
              className="block w-full rounded-xl bg-blue-600 px-6 py-3.5 text-center text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 transition-colors"
            >
              Start free
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 px-6 py-10 text-center text-xs text-slate-500">
        <p className="font-medium text-slate-600">
          STR OS — Wi-Fi capture and repeat-booking for small short-term rental hosts.
        </p>
        <p className="mt-3 space-x-5">
          <Link href="/login" className="font-medium text-slate-600 hover:text-slate-900">
            Sign in
          </Link>
          <Link href="/register" className="font-medium text-slate-600 hover:text-slate-900">
            Create account
          </Link>
        </p>
      </footer>
    </div>
  );
}
