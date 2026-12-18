import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";
import Link from "next/link";
import { TaskPhotoForm } from "@/components/task-photo-form";
import { SubmitButton } from "@/components/submit-button";
import {
  createTaskAction,
  deleteTaskAction,
  removeTaskPhotoAction,
  resetTurnoverAction,
  submitCleanerReportAction,
  toggleTaskAction,
} from "./actions";

const inputClass =
  "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

function formatDay(date: Date | null) {
  if (!date) return null;
  return new Date(date).toLocaleDateString();
}

export default async function TasksPage() {
  const { org } = await requireMembership();

  const [properties, tasks] = await Promise.all([
    db.orm.public.Property.where({ organizationId: org.id })
      .orderBy((p) => p.name.asc())
      .all(),
    db.orm.public.Task.where({ organizationId: org.id })
      .orderBy((t) => t.createdAt.desc())
      .all(),
  ]);

  const openCount = tasks.filter((t) => t.status !== "done").length;

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-zinc-900">Turnover Tasks</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          {openCount} open · cleaning, restock and repairs between stays
        </p>
      </div>

      {properties.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-zinc-500 mb-4">Add a property to start a turnover list.</p>
          <Link
            href="/properties/new"
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            Add Property
          </Link>
        </div>
      ) : (
        <>
          <form
            action={createTaskAction}
            className="rounded-2xl border border-zinc-200 bg-white p-5 mb-6 space-y-3"
          >
            <h2 className="font-semibold text-zinc-900">Add a task</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                name="title"
                required
                placeholder="Replace towels, restock coffee…"
                className={`${inputClass} sm:col-span-2`}
              />
              <select name="propertyId" className={inputClass} defaultValue={properties[0].id}>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input name="dueDate" type="date" className={inputClass} />
              <input
                name="notes"
                placeholder="Notes (optional)"
                className={`${inputClass} sm:col-span-2`}
              />
            </div>
            <SubmitButton
              pendingText="Adding…"
              loadingMessage="Adding task…"
              successMessage="Task added."
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
            >
              Add task
            </SubmitButton>
          </form>

          <div className="space-y-5">
            {properties.map((property) => {
              const list = tasks.filter((t) => t.propertyId === property.id);
              const propertyOpen = list.filter((t) => t.status !== "done").length;

              return (
                <section
                  key={property.id}
                  className="rounded-2xl border border-zinc-200 bg-white overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-zinc-100 bg-zinc-50">
                    <div>
                      <h2 className="font-semibold text-zinc-900">{property.name}</h2>
                      <p className="text-xs text-zinc-500">
                        {propertyOpen} open · {list.length} total
                      </p>
                    </div>
                    <form action={resetTurnoverAction}>
                      <input type="hidden" name="propertyId" value={property.id} />
                      <SubmitButton
                        pendingText="Resetting…"
                        loadingMessage="Resetting tasks…"
                        successMessage="Turnover tasks reset."
                        className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
                      >
                        Reset for next turnover
                      </SubmitButton>
                    </form>
                  </div>

                  {list.length === 0 ? (
                    <p className="px-5 py-4 text-sm text-zinc-400">
                      No tasks for this property yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-zinc-100">
                      {list.map((task) => (
                        <li key={task.id} className="flex items-start gap-3 px-5 py-3">
                          <form action={toggleTaskAction}>
                            <input type="hidden" name="taskId" value={task.id} />
                            <SubmitButton
                              pendingText=""
                              loadingMessage="Updating task…"
                              successMessage="Task updated."
                              aria-label={task.status === "done" ? "Mark open" : "Mark done"}
                              className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border text-xs ${
                                task.status === "done"
                                  ? "border-green-600 bg-green-600 text-white"
                                  : "border-zinc-300 text-transparent hover:border-blue-400"
                              }`}
                            >
                              ✓
                            </SubmitButton>
                          </form>

                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-sm ${
                                task.status === "done"
                                  ? "text-zinc-400 line-through"
                                  : "text-zinc-900"
                              }`}
                            >
                              {task.title}
                            </p>
                            {task.notes && (
                              <p className="text-xs text-zinc-500 mt-0.5">{task.notes}</p>
                            )}
                            <p className="text-xs text-slate-400 mt-0.5">
                              {task.dueDate ? `Due ${formatDay(task.dueDate)}` : "No due date"}
                              {task.completedAt ? ` · Done ${formatDay(task.completedAt)}` : ""}
                            </p>

                            {task.issueFlagged && task.issueNotes && (
                              <p className="mt-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-800">
                                Issue reported: {task.issueNotes}
                              </p>
                            )}

                            {task.photoUrl && (
                              <div className="mt-2 flex items-center gap-2.5">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={task.photoUrl}
                                  alt={`Proof photo for ${task.title}`}
                                  className="h-14 w-14 rounded-lg border border-slate-200 object-cover"
                                />
                                <div className="text-xs">
                                  <a
                                    href={task.photoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-semibold text-blue-600 hover:underline"
                                  >
                                    Open proof photo
                                  </a>
                                  <form action={removeTaskPhotoAction}>
                                    <input type="hidden" name="taskId" value={task.id} />
                                    <SubmitButton
                                      pendingText="Removing…"
                                      loadingMessage="Removing photo…"
                                      successMessage="Photo removed."
                                      className="text-slate-400 hover:text-red-600"
                                    >
                                      Remove
                                    </SubmitButton>
                                  </form>
                                </div>
                              </div>
                            )}

                            {task.status !== "done" && (
                              <TaskPhotoForm taskId={task.id} />
                            )}

                            <form
                              action={submitCleanerReportAction}
                              className="mt-2 flex flex-wrap items-center gap-2"
                            >
                              <input type="hidden" name="taskId" value={task.id} />
                              <input
                                name="photoUrl"
                                type="url"
                                defaultValue={task.photoUrl ?? ""}
                                placeholder="Proof photo URL..."
                                className="rounded-lg border border-slate-200 px-2 py-1 text-xs w-40"
                              />
                              <input
                                name="issueNotes"
                                defaultValue={task.issueNotes ?? ""}
                                placeholder="Flag maintenance / restock issue..."
                                className="rounded-lg border border-slate-200 px-2 py-1 text-xs flex-1 min-w-[160px]"
                              />
                              <SubmitButton
                                pendingText="Saving…"
                                loadingMessage="Saving report…"
                                successMessage="Report saved."
                                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                Save report
                              </SubmitButton>
                            </form>
                          </div>

                          <form action={deleteTaskAction}>
                            <input type="hidden" name="taskId" value={task.id} />
                            <SubmitButton
                              pendingText="Deleting…"
                              loadingMessage="Deleting task…"
                              successMessage="Task deleted."
                              className="text-xs text-zinc-400 hover:text-red-600 transition-colors"
                            >
                              Delete
                            </SubmitButton>
                          </form>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
