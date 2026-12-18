import Link from "next/link";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { updateGuestNotesAction } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export default async function GuestsPage() {
  const { org } = await requireManager();

  const guests = await db.orm.public.Guest.where({
    organizationId: org.id,
  })
    .orderBy((g) => g.createdAt.desc())
    .limit(100)
    .all();

  const optedOut = guests.filter((g) => g.optOutAt).length;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Guests</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {guests.length} contact{guests.length !== 1 ? "s" : ""} captured
            {optedOut > 0 ? ` · ${optedOut} opted out` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/guests/import"
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            Import guests
          </Link>
          <a
            href="/guests/export"
            download
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            Export CSV
          </a>
        </div>
      </div>

      {guests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-zinc-500">
            No guests yet. Guests appear here after they scan your Wi-Fi QR code
            and enter their email.
          </p>
          <Link
            href="/guests/import"
            className="mt-4 inline-block text-sm font-medium text-blue-600 hover:underline"
          >
            Import your past guests →
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50">
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Name</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Email</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Phone</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Source</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Captured</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {guests.map((g) => (
                <tr key={g.id} className="hover:bg-zinc-50 transition-colors align-top">
                  <td className="px-5 py-3 font-medium text-slate-900">
                    <Link
                      href={`/guests/${g.id}`}
                      className="font-semibold text-blue-600 hover:underline"
                    >
                      {[g.firstName, g.lastName].filter(Boolean).join(" ") || "View profile"}
                    </Link>
                    {(g.tags ?? []).length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {(g.tags ?? []).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3 text-zinc-700">
                    <div className="flex items-center gap-1.5">
                      {g.email ?? "—"}
                      {g.otaMasked && (
                        <span className="text-xs text-amber-600 bg-amber-50 rounded px-1.5 py-0.5">
                          OTA relay
                        </span>
                      )}
                      {g.optOutAt && (
                        <span className="text-xs text-zinc-500 bg-zinc-100 rounded px-1.5 py-0.5">
                          Opted out
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-zinc-500">{g.phone ?? "—"}</td>
                  <td className="px-5 py-3">
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 capitalize">
                      {g.source}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-zinc-400">
                    {new Date(g.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-3 min-w-[220px]">
                    <form action={updateGuestNotesAction} className="space-y-1">
                      <input type="hidden" name="guestId" value={g.id} />
                      <textarea
                        name="notes"
                        rows={2}
                        defaultValue={g.notes ?? ""}
                        placeholder="Repeat guest, dog, early check-in…"
                        className="w-full rounded-lg border border-zinc-300 px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
                      />
                      <SubmitButton
                        pendingText="Saving…"
                        loadingMessage="Saving guest note…"
                        successMessage="Guest note saved."
                        className="text-xs font-medium text-blue-600 hover:underline"
                      >
                        Save note
                      </SubmitButton>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
