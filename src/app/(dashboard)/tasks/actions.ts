"use server";

import { revalidatePath } from "next/cache";
import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";
import { sendSms } from "@/lib/sms";
import { dispatchWebhookEvent } from "@/lib/webhooks";

async function ownedProperty(propertyId: string, organizationId: string) {
  return db.orm.public.Property.where({
    id: propertyId,
    organizationId,
  }).first();
}

export async function createTaskAction(formData: FormData) {
  const { org } = await requireMembership();
  const propertyId = String(formData.get("propertyId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const dueRaw = String(formData.get("dueDate") ?? "").trim();

  if (!title) return;
  const property = await ownedProperty(propertyId, org.id);
  if (!property) return;

  const dueDate = dueRaw ? new Date(`${dueRaw}T12:00:00Z`) : null;
  const checklistJson = property.turnoverChecklist
    ? JSON.stringify(
        property.turnoverChecklist
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean)
          .map((item) => ({ item, done: false }))
      )
    : null;

  await db.orm.public.Task.create({
    organizationId: org.id,
    propertyId,
    title,
    notes,
    checklistJson,
    dueDate: dueDate && !Number.isNaN(dueDate.getTime()) ? dueDate : null,
    status: "open",
    completedAt: null,
  });

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

export async function toggleTaskAction(formData: FormData) {
  const { org } = await requireMembership();
  const taskId = String(formData.get("taskId") ?? "");

  const task = await db.orm.public.Task.where({
    id: taskId,
    organizationId: org.id,
  }).first();
  if (!task) return;

  const nextStatus = task.status === "done" ? "open" : "done";

  await db.orm.public.Task.where({ id: task.id }).update({
    status: nextStatus,
    completedAt: nextStatus === "done" ? new Date() : null,
  });

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

export async function submitCleanerReportAction(formData: FormData) {
  const { org } = await requireMembership();
  const taskId = String(formData.get("taskId") ?? "");
  const photoUrl = String(formData.get("photoUrl") ?? "").trim() || null;
  const issueNotes = String(formData.get("issueNotes") ?? "").trim() || null;
  const markDone = formData.get("markDone") === "1";

  const task = await db.orm.public.Task.where({
    id: taskId,
    organizationId: org.id,
  }).first();
  if (!task) return;

  const issueFlagged = Boolean(issueNotes);

  await db.orm.public.Task.where({ id: task.id }).update({
    photoUrl:
      photoUrl && (photoUrl.startsWith("http://") || photoUrl.startsWith("https://"))
        ? photoUrl
        : task.photoUrl,
    issueNotes,
    issueFlagged,
    ...(markDone ? { status: "done", completedAt: new Date() } : {}),
  });

  if (issueFlagged && issueNotes) {
    if (org.notifyPhone) {
      await sendSms({
        to: org.notifyPhone,
        body: `Roomkey Maintenance Alert (${task.title}): ${issueNotes}`,
        organizationId: org.id,
        sourceModule: "cleaner-issue",
      });
    }
    await dispatchWebhookEvent(org.id, "task.issue_reported", {
      taskId: task.id,
      propertyId: task.propertyId,
      title: task.title,
      issueNotes,
      photoUrl,
    });
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

const MAX_PHOTO_BYTES = 400 * 1024;

/** Store a cleaner proof photo inline as a data URL. No storage service needed. */
export async function attachTaskPhotoAction(formData: FormData) {
  const { org } = await requireMembership();
  const taskId = String(formData.get("taskId") ?? "");
  const photo = formData.get("photo");

  if (!taskId || !photo || typeof photo !== "object" || !("arrayBuffer" in photo)) {
    return;
  }

  const file = photo as File;
  if (!file.type.startsWith("image/") || file.size === 0 || file.size > MAX_PHOTO_BYTES) {
    return;
  }

  const task = await db.orm.public.Task.where({
    id: taskId,
    organizationId: org.id,
  }).first();
  if (!task) return;

  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  await db.orm.public.Task.where({ id: task.id }).update({
    photoUrl: `data:${file.type};base64,${base64}`,
  });

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
}

export async function removeTaskPhotoAction(formData: FormData) {
  const { org } = await requireMembership();
  const taskId = String(formData.get("taskId") ?? "");

  const task = await db.orm.public.Task.where({
    id: taskId,
    organizationId: org.id,
  }).first();
  if (!task) return;

  await db.orm.public.Task.where({ id: task.id }).update({ photoUrl: null });
  revalidatePath("/tasks");
}

export async function deleteTaskAction(formData: FormData) {
  const { org } = await requireMembership();
  const taskId = String(formData.get("taskId") ?? "");

  const task = await db.orm.public.Task.where({
    id: taskId,
    organizationId: org.id,
  }).first();
  if (!task) return;

  await db.orm.public.Task.where({ id: task.id }).delete();
  revalidatePath("/tasks");
}

export async function resetTurnoverAction(formData: FormData) {
  const { org } = await requireMembership();
  const propertyId = String(formData.get("propertyId") ?? "");

  if (!(await ownedProperty(propertyId, org.id))) return;

  const done = await db.orm.public.Task.where({
    organizationId: org.id,
    propertyId,
    status: "done",
  }).all();

  for (const task of done) {
    await db.orm.public.Task.where({ id: task.id }).update({
      status: "open",
      completedAt: null,
    });
  }

  revalidatePath("/tasks");
}
