import Link from "next/link";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-zinc-900">
      {/* Hero */}
      <section className="px-6 pt-16 pb-14 border-b border-zinc-100">
        <div className="max-w-3xl mx-auto text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-blue-50 px-4 py-1.5 text-sm font-medium text-blue-700">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
            For 1–5 property hosts in drive-to markets
          </div>

          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-5">
            Turn Airbnb guests into repeat guests
          </h1>
          <p className="text-xl text-zinc-600 max-w-xl mx-auto mb-3">
            Guests scan a QR code at your place, enter an email, and get the
            Wi-Fi password. You keep the contact.
          </p>
          <p className="text-sm text-zinc-500 mb-9">
            No router hardware. No UniFi. A two-minute setup on the Wi-Fi you
            already have.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/register"
              className="rounded-xl bg-blue-600 px-8 py-3.5 text-base font-semibold text-white shadow-sm hover:bg-blue-500 transition-colors"
            >
              Start free
            </Link>
            <a
              href="#how"
              className="rounded-xl border border-zinc-200 bg-white px-8 py-3.5 text-base font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors"
            >
              See how it works
            </a>
          </div>
        </div>
      </section>

      {/* The pain */}
      <section className="px-6 py-14 bg-zinc-50 border-b border-zinc-100">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold mb-3">
            Airbnb hides the guest email on purpose
          </h2>
          <p className="text-zinc-600 max-w-2xl mb-6">
            Guests write to you through a masked address, so you cannot build a
            repeat list. A guest who books direct next time saves you the OTA
            fee — and saves them the service fee.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { value: "14–16%", label: "OTA fee you avoid on a direct repeat stay" },
              { value: "$1,000", label: "One mid-size repeat stay" },
              { value: "$150", label: "Saved on that one stay — more than a year of this tool" },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-zinc-200 bg-white p-5">
                <p className="text-2xl font-bold text-blue-600">{s.value}</p>
                <p className="text-sm text-zinc-500 mt-1 leading-relaxed">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="px-6 py-16">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold mb-8 text-center">
            Three steps, no hardware
          </h2>
          <ol className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              {
                title: "Print the QR card",
                body: "Download the QR, frame it, and put it by the router or on the kitchen counter.",
              },
              {
                title: "Guest scans and enters an email",
                body: "The password appears at once on the phone. The guest gets a consent notice.",
              },
              {
                title: "You keep the contact",
                body: "Thank-you note after checkout, then seasonal return offers with a page that takes dates.",
              },
            ].map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-zinc-200 p-6">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-700 mb-3">
                  {i + 1}
                </span>
                <h3 className="font-semibold mb-1">{s.title}</h3>
                <p className="text-sm text-zinc-500 leading-relaxed">{s.body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <p className="text-sm font-medium text-amber-900 mb-1">
              The QR works only when it is the easiest way in
            </p>
            <p className="text-sm text-amber-800 leading-relaxed">
              We coach you to remove the Wi-Fi password from your Airbnb and
              VRBO check-in messages. If the password is still in the message,
              guests skip the QR.
            </p>
          </div>
        </div>
      </section>

      {/* Dead-end fix */}
      <section className="px-6 py-14 bg-zinc-50 border-y border-zinc-100">
        <div className="max-w-3xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h2 className="text-2xl font-bold mb-3">
              No booking site? No problem.
            </h2>
            <p className="text-zinc-600 leading-relaxed">
              The return offer opens a hosted page that takes dates and guest
              count, then emails you. You reply with a Stripe invoice, Venmo or
              Zelle link. The loop closes on day one, with no OwnerRez, Lodgify
              or Hospitable account.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-6">
            <p className="text-sm font-medium mb-3">The follow-up sequence</p>
            <ul className="space-y-2 text-sm text-zinc-600">
              <li>✅ Thanks email the day after checkout</li>
              <li>✅ Return offer about 6 months later</li>
              <li>✅ One reminder about 10 months later</li>
              <li>✅ Every link opens a page that takes dates</li>
              <li>✅ Consent logged for every capture</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Who it is for */}
      <section className="px-6 py-14">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold mb-6">Built for drive-to stays</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-green-200 bg-green-50 p-5">
              <p className="text-sm font-semibold text-green-900 mb-2">
                A good fit
              </p>
              <ul className="text-sm text-green-800 space-y-1">
                <li>Cabins, lake houses, coastal and ski homes</li>
                <li>Families and groups who come back each year</li>
                <li>1–5 properties, no PMS or a light PMS</li>
                <li>Hosts who want repeat guests, not a platform</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <p className="text-sm font-semibold text-zinc-900 mb-2">
                Not a good fit yet
              </p>
              <ul className="text-sm text-zinc-600 space-y-1">
                <li>Downtown apartments for one-off wedding or work stays</li>
                <li>Hosts who need a full PMS or channel manager</li>
                <li>Hosts who want a guidebook builder first</li>
                <li>Large portfolios that need hardware Wi-Fi capture</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison */}
      <section className="px-6 py-14 bg-zinc-50 border-y border-zinc-100">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold mb-6">Why not the others?</h2>
          <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-white">
                  <th className="text-left px-4 py-3 font-medium text-zinc-600">Tool</th>
                  <th className="text-left px-4 py-3 font-medium text-zinc-600">What it does</th>
                  <th className="text-left px-4 py-3 font-medium text-zinc-600">Our difference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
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
                  <tr key={r.tool}>
                    <td className="px-4 py-3 font-medium text-zinc-900 whitespace-nowrap">{r.tool}</td>
                    <td className="px-4 py-3 text-zinc-600">{r.does}</td>
                    <td className="px-4 py-3 text-zinc-600">{r.diff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="px-6 py-16">
        <div className="max-w-md mx-auto text-center">
          <h2 className="text-2xl font-bold mb-2">Simple price</h2>
          <p className="text-sm text-zinc-500 mb-8">
            One repeat stay covers the year. Cancel any time.
          </p>

          <div className="rounded-2xl border border-zinc-200 p-8 text-left">
            <p className="text-sm font-medium text-zinc-500">Starter</p>
            <p className="mt-1 mb-1">
              <span className="text-4xl font-bold">$19</span>
              <span className="text-zinc-500"> / month</span>
            </p>
            <p className="text-sm text-zinc-500 mb-6">Up to 3 properties</p>

            <ul className="space-y-2 text-sm text-zinc-700 mb-6">
              <li>✅ QR Wi-Fi capture with your branding</li>
              <li>✅ Guest database, consent logged</li>
              <li>✅ Three-step return sequence</li>
              <li>✅ Hosted repeat-stay request page</li>
              <li>✅ iCal stay import</li>
            </ul>

            <p className="text-xs text-zinc-500 mb-6">
              More properties? $9 per property per month. No hardware cost, ever.
            </p>

            <Link
              href="/register"
              className="block rounded-xl bg-blue-600 px-6 py-3 text-center text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
            >
              Start free
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-100 px-6 py-8 text-center text-xs text-zinc-400">
        <p>
          Wi-Fi capture and repeat-booking for small short-term rental hosts.
        </p>
        <p className="mt-2 space-x-4">
          <Link href="/login" className="hover:text-zinc-600">
            Sign in
          </Link>
          <Link href="/register" className="hover:text-zinc-600">
            Create account
          </Link>
        </p>
      </footer>
    </div>
  );
}
