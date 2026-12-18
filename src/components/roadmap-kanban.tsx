"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import type { LiveMetrics, RoadmapCardDTO, RoadmapStatus } from "@/lib/roadmap";
import {
  createRoadmapItemAction,
  deleteRoadmapItemAction,
  moveRoadmapItemAction,
  upvoteRoadmapItemAction,
} from "@/app/(dashboard)/roadmap/actions";
import { SubmitButton } from "./submit-button";
import { useToast } from "./toast-provider";

const COLUMNS: {
  id: RoadmapStatus;
  title: string;
  dot: string;
  badge: string;
}[] = [
  {
    id: "backlog",
    title: "Backlog",
    dot: "bg-slate-400",
    badge: "bg-slate-100 text-slate-700",
  },
  {
    id: "planned",
    title: "Planned",
    dot: "bg-amber-500",
    badge: "bg-amber-50 text-amber-800",
  },
  {
    id: "in_progress",
    title: "In Progress",
    dot: "bg-blue-600",
    badge: "bg-blue-50 text-blue-700",
  },
  {
    id: "shipped",
    title: "Shipped",
    dot: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700",
  },
];

const CATEGORY_LABELS: Record<string, { label: string; style: string }> = {
  growth: { label: "Growth", style: "bg-blue-50 text-blue-700" },
  booking: { label: "Booking", style: "bg-indigo-50 text-indigo-700" },
  guest_ux: { label: "Guest UX", style: "bg-emerald-50 text-emerald-700" },
  ops: { label: "Ops", style: "bg-amber-50 text-amber-800" },
  integrations: { label: "Integrations", style: "bg-purple-50 text-purple-700" },
};

const PRIORITY_STYLE: Record<string, string> = {
  high: "text-red-600 bg-red-50",
  medium: "text-amber-700 bg-amber-50",
  low: "text-slate-600 bg-slate-100",
};

function formatLiveBadge(
  metricKey: string | null,
  m: LiveMetrics
): string | null {
  switch (metricKey) {
    case "direct_bookings":
      return `Live: ${m.directBookingPagesOn}/${m.properties} booking pages ON · ${m.confirmedBookings} booked`;
    case "wifi_captures":
      return `Live: ${m.guests} guests · ${m.wifiScans} QR scans`;
    case "promos":
      return `Live: ${m.promos} active promos · ${m.upsells} upsells`;
    case "upsells":
      return `Live: ${m.upsells} upsells · ${m.upsellOrders} paid orders`;
    case "waitlist":
      return `Live: ${m.waitlist} waitlisted`;
    case "feedback":
      return `Live: ${m.openFeedback} open private feedback`;
    case "webhooks":
      return `Live: ${m.webhooks} active webhooks`;
    case "tasks":
      return `Live: ${m.openTasks} open · ${m.doneTasks} completed`;
    case "inquiries":
      return `Live: ${m.inquiries} repeat requests`;
    case "messages":
      return `Live: ${m.messagesSent} messages sent`;
    default:
      return null;
  }
}

interface Props {
  initialItems: RoadmapCardDTO[];
  initialMetrics: LiveMetrics;
  initialUpdatedAt: string;
}

export function RoadmapKanban({
  initialItems,
  initialMetrics,
  initialUpdatedAt,
}: Props) {
  const [items, setItems] = useState<RoadmapCardDTO[]>(initialItems);
  const [metrics, setMetrics] = useState<LiveMetrics>(initialMetrics);
  const [updatedAt, setUpdatedAt] = useState<string>(initialUpdatedAt);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const { pushToast, updateToast } = useToast();
  const [, startTransition] = useTransition();

  const refreshLive = useCallback(async (notify = false) => {
    setRefreshing(true);
    const toastId = notify
      ? pushToast({ kind: "loading", message: "Refreshing live data…" })
      : null;
    try {
      const res = await fetch("/api/roadmap", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          items: RoadmapCardDTO[];
          metrics: LiveMetrics;
          updatedAt: string;
        };
        setItems(data.items);
        setMetrics(data.metrics);
        setUpdatedAt(data.updatedAt);
        if (toastId && notify) {
          updateToast(toastId, { kind: "success", message: "Live data refreshed." });
        }
      } else if (toastId) {
        updateToast(toastId, { kind: "error", message: "Could not refresh data." });
      }
    } catch {
      if (toastId) {
        updateToast(toastId, { kind: "error", message: "Could not refresh data." });
      }
    } finally {
      setRefreshing(false);
    }
  }, [pushToast, updateToast]);

  // Poll live telemetry every 30 seconds so the board stays in sync with DB activity.
  useEffect(() => {
    const id = setInterval(() => {
      void refreshLive();
    }, 30_000);
    return () => clearInterval(id);
  }, [refreshLive]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, categoryFilter, search]);

  function handleMove(itemId: string, nextStatus: RoadmapStatus) {
    setItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, status: nextStatus } : i))
    );
    const toastId = pushToast({ kind: "loading", message: "Saving card move…" });
    startTransition(async () => {
      try {
        await moveRoadmapItemAction(itemId, nextStatus);
        updateToast(toastId, { kind: "success", message: "Roadmap card saved." });
        await refreshLive();
      } catch {
        updateToast(toastId, { kind: "error", message: "Could not save card move." });
      }
    });
  }

  function handleUpvote(itemId: string) {
    setItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, votes: i.votes + 1 } : i))
    );
    const toastId = pushToast({ kind: "loading", message: "Saving vote…" });
    startTransition(async () => {
      try {
        await upvoteRoadmapItemAction(itemId);
        updateToast(toastId, { kind: "success", message: "Vote saved." });
      } catch {
        updateToast(toastId, { kind: "error", message: "Could not save vote." });
      }
    });
  }

  function handleDelete(itemId: string) {
    setItems((prev) => prev.filter((i) => i.id !== itemId));
    const toastId = pushToast({ kind: "loading", message: "Deleting card…" });
    startTransition(async () => {
      try {
        await deleteRoadmapItemAction(itemId);
        updateToast(toastId, { kind: "success", message: "Roadmap card deleted." });
      } catch {
        updateToast(toastId, { kind: "error", message: "Could not delete card." });
      }
    });
  }

  async function handleCreate(formData: FormData) {
    const toastId = pushToast({ kind: "loading", message: "Creating card…" });
    startTransition(async () => {
      try {
        await createRoadmapItemAction(formData);
        setShowAddForm(false);
        updateToast(toastId, { kind: "success", message: "Roadmap item created." });
        await refreshLive();
      } catch {
        updateToast(toastId, { kind: "error", message: "Could not create roadmap item." });
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Header & Live Sync Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Product Roadmap
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Data
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Drag cards across columns to update status. Metrics sync live from
            Postgres · updated{" "}
            {new Date(updatedAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void refreshLive(true)}
            disabled={refreshing}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {refreshing ? "Syncing…" : "↻ Refresh live data"}
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700"
          >
            {showAddForm ? "Close form" : "+ Add roadmap item"}
          </button>
        </div>
      </div>

      {/* Live Org Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {[
          {
            label: "Booking Pages ON",
            value: `${metrics.directBookingPagesOn}/${metrics.properties}`,
          },
          { label: "Guests Captured", value: metrics.guests },
          { label: "Direct Bookings", value: metrics.confirmedBookings },
          { label: "Repeat Requests", value: metrics.inquiries },
          { label: "Open Tasks", value: metrics.openTasks },
          { label: "Active Webhooks", value: metrics.webhooks },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-xs"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {stat.label}
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Add Card Form */}
      {showAddForm && (
        <form
          action={handleCreate}
          className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm space-y-3"
        >
          <h2 className="text-sm font-semibold text-slate-900">
            New Roadmap Item
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              name="title"
              required
              placeholder="Feature title (e.g. Apple Pay on direct bookings)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              name="metricKey"
              defaultValue=""
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">No live metric badge</option>
              <option value="direct_bookings">Live metric: Direct Bookings</option>
              <option value="wifi_captures">Live metric: Wi-Fi Captures</option>
              <option value="promos">Live metric: Promos &amp; Upsells</option>
              <option value="waitlist">Live metric: Date Waitlist</option>
              <option value="feedback">Live metric: Review Shield</option>
              <option value="webhooks">Live metric: Webhooks</option>
              <option value="tasks">Live metric: Turnover Tasks</option>
              <option value="inquiries">Live metric: Repeat Requests</option>
              <option value="messages">Live metric: Outbound Messages</option>
            </select>
          </div>
          <textarea
            name="description"
            rows={2}
            placeholder="Short description of customer value..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-3 gap-3">
            <select
              name="status"
              defaultValue="backlog"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="backlog">Backlog</option>
              <option value="planned">Planned</option>
              <option value="in_progress">In Progress</option>
              <option value="shipped">Shipped</option>
            </select>
            <select
              name="priority"
              defaultValue="medium"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>
            <select
              name="category"
              defaultValue="growth"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="growth">Growth</option>
              <option value="booking">Booking</option>
              <option value="guest_ux">Guest UX</option>
              <option value="ops">Ops</option>
              <option value="integrations">Integrations</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <SubmitButton
              pendingText="Creating…"
              notify={false}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Create card
            </SubmitButton>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {["all", "growth", "booking", "guest_ux", "ops", "integrations"].map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  categoryFilter === cat
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {cat === "all" ? "All" : CATEGORY_LABELS[cat]?.label ?? cat}
              </button>
            )
          )}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter roadmap cards..."
          className="w-full sm:w-56 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
        />
      </div>

      {/* 4-Column Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
        {COLUMNS.map((col, colIndex) => {
          const colItems = filtered
            .filter((i) => i.status === col.id)
            .sort((a, b) => b.votes - a.votes);
          const isOver = dragOverCol === col.id;

          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCol(col.id);
              }}
              onDragLeave={() => setDragOverCol(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverCol(null);
                const id = e.dataTransfer.getData("text/plain") || draggedId;
                if (id) handleMove(id, col.id);
                setDraggedId(null);
              }}
              className={`rounded-2xl border p-3.5 transition-colors min-h-[260px] ${
                isOver
                  ? "border-blue-400 bg-blue-50/50"
                  : "border-slate-200/90 bg-slate-100/70"
              }`}
            >
              {/* Column header */}
              <div className="flex items-center justify-between px-1 pb-3">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${col.dot}`} />
                  <h2 className="text-sm font-bold text-slate-900">
                    {col.title}
                  </h2>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${col.badge}`}
                >
                  {colItems.length}
                </span>
              </div>

              {/* Cards */}
              <div className="space-y-3">
                {colItems.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300/80 py-8 text-center text-xs text-slate-400">
                    Drop a card here
                  </p>
                ) : (
                  colItems.map((card) => {
                    const cat = CATEGORY_LABELS[card.category] ?? {
                      label: card.category,
                      style: "bg-slate-100 text-slate-700",
                    };
                    const liveBadge = formatLiveBadge(card.metricKey, metrics);
                    const prevCol = COLUMNS[colIndex - 1]?.id;
                    const nextCol = COLUMNS[colIndex + 1]?.id;

                    return (
                      <div
                        key={card.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedId(card.id);
                          e.dataTransfer.setData("text/plain", card.id);
                        }}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDragOverCol(null);
                        }}
                        className="group cursor-grab active:cursor-grabbing rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs hover:border-blue-300 hover:shadow-md transition-all space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${cat.style}`}
                            >
                              {cat.label}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                                PRIORITY_STYLE[card.priority] ??
                                "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {card.priority}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleUpvote(card.id)}
                            title="Upvote item"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                          >
                            ▲ {card.votes}
                          </button>
                        </div>

                        <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                          {card.title}
                        </h3>

                        {card.description && (
                          <p className="text-xs text-slate-500 leading-relaxed">
                            {card.description}
                          </p>
                        )}

                        {liveBadge && (
                          <div className="rounded-lg bg-slate-50 border border-slate-100 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 flex-none rounded-full bg-emerald-500" />
                            <span className="truncate">{liveBadge}</span>
                          </div>
                        )}

                        {/* Quick move & delete footer */}
                        <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                          <div className="flex items-center gap-2">
                            {prevCol && (
                              <button
                                type="button"
                                onClick={() => handleMove(card.id, prevCol)}
                                className="font-semibold text-slate-500 hover:text-slate-900"
                              >
                                ← Back
                              </button>
                            )}
                            {nextCol && (
                              <button
                                type="button"
                                onClick={() => handleMove(card.id, nextCol)}
                                className="font-semibold text-blue-600 hover:text-blue-800"
                              >
                                Advance →
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDelete(card.id)}
                            className="text-slate-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
