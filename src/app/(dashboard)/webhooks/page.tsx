import { requireOwner } from "@/lib/auth";
import { db } from "@/prisma/db";
import { WEBHOOK_EVENTS } from "@/lib/webhooks";
import { createWebhookAction, deleteWebhookAction } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export default async function WebhooksPage() {
  const { org } = await requireOwner();

  const endpoints = await db.orm.public.WebhookEndpoint.where({
    organizationId: org.id,
  })
    .orderBy((e) => e.createdAt.desc())
    .all();

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Webhooks &amp; Zapier
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Send signed HMAC-SHA256 JSON events to Zapier, Make, Google Sheets, or
          your own backend.
        </p>
      </div>

      <form
        action={createWebhookAction}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
      >
        <h2 className="text-base font-semibold text-slate-900">
          Add webhook endpoint
        </h2>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Endpoint URL
          </label>
          <input
            name="url"
            type="url"
            required
            placeholder="https://hooks.zapier.com/hooks/catch/..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <p className="text-xs font-medium text-slate-600 mb-2">
            Events to subscribe to (leave all unchecked for all events)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {WEBHOOK_EVENTS.map((ev) => (
              <label
                key={ev}
                className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700"
              >
                <input type="checkbox" name="events" value={ev} defaultChecked />
                <span className="truncate font-mono">{ev}</span>
              </label>
            ))}
          </div>
        </div>
        <SubmitButton
          pendingText="Creating…"
          loadingMessage="Creating webhook…"
          successMessage="Webhook created."
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Create webhook
        </SubmitButton>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Configured Endpoints ({endpoints.length})
        </h2>
        {endpoints.length === 0 ? (
          <p className="text-sm text-slate-500">No webhooks configured yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {endpoints.map((ep) => (
              <li key={ep.id} className="py-4 space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 break-all">
                      {ep.url}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Signing secret:{" "}
                      <span className="font-mono text-slate-700">
                        {ep.secret}
                      </span>
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Events: {ep.events.join(", ")}
                      {ep.lastStatus !== null
                        ? ` · Last HTTP ${ep.lastStatus}`
                        : ""}
                    </p>
                  </div>
                  <form action={deleteWebhookAction}>
                    <input type="hidden" name="endpointId" value={ep.id} />
                    <SubmitButton
                      pendingText="Deleting…"
                      loadingMessage="Deleting webhook…"
                      successMessage="Webhook deleted."
                      className="text-xs font-medium text-slate-400 hover:text-red-600"
                    >
                      Delete
                    </SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
