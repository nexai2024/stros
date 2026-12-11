"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";

export async function resolveFeedbackAction(formData: FormData) {
  const { org } = await requireManager();
  const feedbackId = String(formData.get("feedbackId") ?? "");
  const resolutionNotes = String(formData.get("resolutionNotes") ?? "").trim() || null;
  const status = String(formData.get("status") ?? "resolved");

  const item = await db.orm.public.ReviewFeedback.where({
    id: feedbackId,
    organizationId: org.id,
  }).first();
  if (!item) return;

  await db.orm.public.ReviewFeedback.where({ id: item.id }).update({
    status: status === "open" ? "open" : "resolved",
    resolutionNotes,
    resolvedAt: status === "open" ? null : new Date(),
  });

  revalidatePath("/feedback");
  revalidatePath("/dashboard");
}
