"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { ROADMAP_CATEGORIES, ROADMAP_STATUSES } from "@/lib/roadmap";

export async function createRoadmapItemAction(formData: FormData) {
  const { org } = await requireManager();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const rawStatus = String(formData.get("status") ?? "backlog");
  const rawPriority = String(formData.get("priority") ?? "medium");
  const rawCategory = String(formData.get("category") ?? "growth");
  const metricKey = String(formData.get("metricKey") ?? "").trim() || null;

  if (!title) return;

  const status = (ROADMAP_STATUSES as readonly string[]).includes(rawStatus)
    ? rawStatus
    : "backlog";
  const priority = ["low", "medium", "high"].includes(rawPriority)
    ? rawPriority
    : "medium";
  const category = (ROADMAP_CATEGORIES as readonly string[]).includes(rawCategory)
    ? rawCategory
    : "growth";

  const count = await db.orm.public.RoadmapItem.where({
    organizationId: org.id,
  }).aggregate((a) => ({ count: a.count() }));

  await db.orm.public.RoadmapItem.create({
    organizationId: org.id,
    title,
    description,
    status,
    priority,
    category,
    votes: 1,
    metricKey,
    position: count.count,
  });

  revalidatePath("/roadmap");
}

export async function moveRoadmapItemAction(itemId: string, nextStatus: string) {
  const { org } = await requireManager();
  if (!(ROADMAP_STATUSES as readonly string[]).includes(nextStatus)) return;

  const item = await db.orm.public.RoadmapItem.where({
    id: itemId,
    organizationId: org.id,
  }).first();
  if (!item) return;

  await db.orm.public.RoadmapItem.where({ id: item.id }).update({
    status: nextStatus,
  });

  revalidatePath("/roadmap");
}

export async function upvoteRoadmapItemAction(itemId: string) {
  const { org } = await requireManager();

  const item = await db.orm.public.RoadmapItem.where({
    id: itemId,
    organizationId: org.id,
  }).first();
  if (!item) return;

  await db.orm.public.RoadmapItem.where({ id: item.id }).update({
    votes: item.votes + 1,
  });

  revalidatePath("/roadmap");
}

export async function deleteRoadmapItemAction(itemId: string) {
  const { org } = await requireManager();

  const item = await db.orm.public.RoadmapItem.where({
    id: itemId,
    organizationId: org.id,
  }).first();
  if (!item) return;

  await db.orm.public.RoadmapItem.where({ id: item.id }).delete();
  revalidatePath("/roadmap");
}
