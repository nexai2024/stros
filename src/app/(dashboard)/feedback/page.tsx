import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { resolveFeedbackAction } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export default async function FeedbackPage() {
  const { org } = await requireManager();

  const [items, properties] = await Promise.all([
    db.orm.public.ReviewFeedback.where({ organizationId: org.id })
      .orderBy((f) => f.createdAt.desc())
      .all(),
    db.orm.public.Property.where({ organizationId: org.id }).all(),
  ]);

  const propMap = new Map(properties.map((p) => [p.id, p.name]));
  const openCount = items.filter((i) => i.status === "open").length;

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">
          Review Shield Feedback
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Private low-rating feedback intercepted before it becomes a public
          review · {openCount} open
        </p>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-slate-500 text-sm">
            No private feedback yet. When guests rate below 4 stars on your
            Review Shield page, their message appears here immediately.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                      {item.rating} / 5 ★
                    </span>
                    <span className="text-sm font-semibold text-slate-900">
                      {propMap.get(item.propertyId) ?? "Property"}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        item.status === "resolved"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {item.email ?? "Anonymous guest"} ·{" "}
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
                {item.email && (
                  <a
                    href={`mailto:${item.email}?subject=${encodeURIComponent(`Following up on your stay at ${propMap.get(item.propertyId) ?? "our property"}`)}`}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50"
                  >
                    Reply to guest
                  </a>
                )}
              </div>

              {item.message && (
                <p className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-800 mb-4 whitespace-pre-wrap">
                  {item.message}
                </p>
              )}

              <form
                action={resolveFeedbackAction}
                className="flex flex-wrap items-center gap-2"
              >
                <input type="hidden" name="feedbackId" value={item.id} />
                <input
                  name="resolutionNotes"
                  defaultValue={item.resolutionNotes ?? ""}
                  placeholder="Resolution notes (e.g. sent cleaner, refunded $50)..."
                  className="flex-1 min-w-[200px] rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
                <input
                  type="hidden"
                  name="status"
                  value={item.status === "resolved" ? "open" : "resolved"}
                />
                <SubmitButton
                  pendingText="Saving…"
                  loadingMessage="Saving feedback update…"
                  successMessage="Feedback updated."
                  className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  {item.status === "resolved" ? "Reopen" : "Mark resolved"}
                </SubmitButton>
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
