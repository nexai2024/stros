import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { db } from "@/prisma/db";
import { SubmitButton } from "@/components/submit-button";
import { resolveOrgGuestBaseUrl } from "@/lib/guest-url";
import {
  loadDemoDataAction,
  openBillingPortalAction,
  renameOrgAction,
  startSubscriptionAction,
  updateWorkspaceSettingsAction,
} from "./actions";

const inputClass =
  "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

const ERRORS: Record<string, string> = {
  phone: "Use a phone number with 7 to 20 digits, for example +1 555 123 4567.",
  goal: "The monthly goal must be between 1 and 500.",
  domain: "Enter a domain like wifi.yourbrand.com, without https:// or a path.",
};

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; demo?: string; error?: string }>;
}) {
  const { org } = await requireOwner();
  const { saved, demo, error } = await searchParams;

  const propertyCount = await db.orm.public.Property.where({
    organizationId: org.id,
  }).aggregate((a) => ({
    count: a.count(),
  }));

  const baseUrl = await resolveOrgGuestBaseUrl(org);

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-zinc-900">Settings</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Alerts, goals, white-label domain and demo data. Owners only.
        </p>
      </div>

      {saved && (
        <p className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          Settings saved.
        </p>
      )}

      {error && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {ERRORS[error] ?? "Check the values and try again."}
        </p>
      )}

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 mb-6">
        <h2 className="font-semibold text-zinc-900 mb-1">Alerts and goal</h2>
        <p className="text-sm text-zinc-500 mb-4">
          Get a text when a repeat-stay request arrives. Set the monthly email
          goal that shows on the dashboard.
        </p>

        <form action={updateWorkspaceSettingsAction} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1">
              Alert phone (SMS)
            </label>
            <input
              name="notifyPhone"
              type="tel"
              defaultValue={org.notifyPhone ?? ""}
              placeholder="+1 555 123 4567"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-zinc-400">
              Leave empty to turn SMS off. Texts are sent only when Twilio keys
              are set.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1">
              Monthly guest goal
            </label>
            <input
              name="monthlyGuestGoal"
              type="number"
              min={1}
              max={500}
              defaultValue={org.monthlyGuestGoal}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1">
              White-label guest domain
            </label>
            <input
              name="customDomain"
              type="text"
              defaultValue={org.customDomain ?? ""}
              placeholder="wifi.yourbrand.com"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-zinc-400">
              All QR codes and emails then use this domain. Add a DNS CNAME
              record that points the domain to the app host. Wait for DNS, then
              test one guest page.
            </p>
            <p className="mt-1 text-xs text-zinc-500 break-all">
              Guest pages use: <span className="text-zinc-700">{baseUrl}</span>
            </p>
          </div>

          <SubmitButton
            pendingText="Saving…"
            loadingMessage="Saving workspace settings…"
            successMessage="Settings saved."
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            Save settings
          </SubmitButton>
        </form>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 mb-6">
        <h2 className="font-semibold text-zinc-900 mb-3">Workspace</h2>
        <form action={renameOrgAction} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-zinc-600 mb-1">
              Workspace name
            </label>
            <input name="name" defaultValue={org.name} required className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs text-zinc-500">
            <p>
              Plan: <span className="capitalize text-zinc-700">{org.plan}</span>
            </p>
            <p className="break-all">
              Slug: <span className="text-zinc-700">{org.slug}</span>
            </p>
          </div>
          <SubmitButton
            pendingText="Saving…"
            loadingMessage="Saving workspace name…"
            successMessage="Workspace name saved."
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            Save name
          </SubmitButton>
        </form>
      </div>

      {/* Self-Serve Subscription Billing */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 mb-6 shadow-xs">
        <div className="flex items-center justify-between gap-4 mb-2">
          <h2 className="font-semibold text-slate-900">Subscription &amp; Billing</h2>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 capitalize">
            {org.plan} plan
            {org.subscriptionStatus ? ` · ${org.subscriptionStatus}` : ""}
          </span>
        </div>
        <p className="text-sm text-slate-500 mb-4">
          Starter is $19/mo for up to 3 properties (+$9/extra property). Pro is
          $49/mo with unlimited properties, SMS broadcasts, and webhooks.
        </p>
        <div className="flex flex-wrap gap-3">
          {org.stripeCustomerId ? (
            <form action={openBillingPortalAction}>
              <SubmitButton
                pendingText="Opening…"
                loadingMessage="Opening billing portal…"
                successMessage={null}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Manage Billing Portal
              </SubmitButton>
            </form>
          ) : (
            <>
              <form action={startSubscriptionAction}>
                <input type="hidden" name="plan" value="starter" />
                <SubmitButton
                  pendingText="Starting checkout…"
                  loadingMessage="Starting secure checkout…"
                  successMessage={null}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Upgrade to Starter ($19/mo)
                </SubmitButton>
              </form>
              <form action={startSubscriptionAction}>
                <input type="hidden" name="plan" value="pro" />
                <SubmitButton
                  pendingText="Starting checkout…"
                  loadingMessage="Starting secure checkout…"
                  successMessage={null}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Upgrade to Pro ($49/mo)
                </SubmitButton>
              </form>
            </>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 mb-6 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold text-zinc-900 mb-1">Brand and logos</h2>
          <p className="text-sm text-zinc-500">
            Download the logo files. See the colours, the type and the space
            rules for cards and guest pages.
          </p>
        </div>
        <Link
          href="/settings/brand"
          className="flex-none rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
        >
          Open
        </Link>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="font-semibold text-zinc-900 mb-1">Demo data</h2>
        <p className="text-sm text-zinc-500 mb-4">
          Adds one sample property, its guest page, two guests, three turnover
          tasks and one repeat request. Use it to try every screen.
        </p>

        {demo === "exists" && (
          <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Demo data is for an empty workspace. You already have a property.
          </p>
        )}

        <form action={loadDemoDataAction}>
          <SubmitButton
            pendingText="Loading demo…"
            loadingMessage="Adding demo data…"
            successMessage="Demo data loaded."
            disabled={propertyCount.count > 0}
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors disabled:opacity-50"
          >
            Load demo data
          </SubmitButton>
        </form>
      </div>
    </div>
  );
}
