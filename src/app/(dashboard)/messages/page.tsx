import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import Link from "next/link";

const FILTERS = ["all", "sent", "failed", "pending"] as const;

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { org } = await requireManager();
  const { status } = await searchParams;
  const filter = FILTERS.includes((status ?? "all") as (typeof FILTERS)[number])
    ? (status ?? "all")
    : "all";

  const messages =
    filter === "all"
      ? await db.orm.public.OutboundMessage.where({
          organizationId: org.id,
        })
          .orderBy((m) => m.createdAt.desc())
          .limit(100)
          .all()
      : await db.orm.public.OutboundMessage.where({
          organizationId: org.id,
        })
          .where((m) => m.status.eq(filter))
          .orderBy((m) => m.createdAt.desc())
          .limit(100)
          .all();

  const missingKey = !process.env.RESEND_API_KEY;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-zinc-900">Message log</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Every email the app sends is logged here: guest mail, requests and
          campaigns.
        </p>
      </div>

      {missingKey && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          RESEND_API_KEY is not set. Messages show as failed and no email leaves
          the app.
        </p>
      )}

      <div className="flex gap-2 mb-4">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "all" ? "/messages" : `/messages?status=${f}`}
            className={`rounded-lg px-3 py-1.5 text-sm capitalize ${
              f === filter
                ? "bg-blue-600 text-white"
                : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            {f}
          </Link>
        ))}
      </div>

      {messages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-zinc-500">No messages yet.</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50">
                <th className="text-left px-5 py-3 font-medium text-zinc-600">To</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Subject</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Source</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Status</th>
                <th className="text-left px-5 py-3 font-medium text-zinc-600">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {messages.map((m) => (
                <tr key={m.id} className="hover:bg-zinc-50 transition-colors">
                  <td className="px-5 py-3 text-zinc-700">{m.to}</td>
                  <td className="px-5 py-3 text-zinc-900 max-w-xs truncate">
                    {m.subject ?? "—"}
                  </td>
                  <td className="px-5 py-3 text-zinc-500">{m.sourceModule}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        m.status === "sent"
                          ? "bg-green-50 text-green-700"
                          : m.status === "failed"
                            ? "bg-red-50 text-red-700"
                            : "bg-zinc-100 text-zinc-500"
                      }`}
                    >
                      {m.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-zinc-400 whitespace-nowrap">
                    {new Date(m.createdAt).toLocaleString()}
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
