"use server";

import { revalidatePath } from "next/cache";
import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";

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
  if (!(await ownedProperty(propertyId, org.id))) return;

  const dueDate = dueRaw ? new Date(`${dueRaw}T12:00:00Z`) : null;

  await db.orm.public.Task.create({
    organizationId: org.id,
    propertyId,
    title,
    notes,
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
