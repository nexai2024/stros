"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";

const ALLOWED = ["new", "contacted", "booked", "declined"];

export async function updateInquiryStatusAction(formData: FormData) {
  const { org } = await requireManager();
  const inquiryId = String(formData.get("inquiryId") ?? "");
  const status = String(formData.get("status") ?? "");

  if (!ALLOWED.includes(status)) return;

  const inquiry = await db.orm.public.RepeatInquiry.where({
    id: inquiryId,
    organizationId: org.id,
  }).first();
  if (!inquiry) return;

  const notesField = formData.get("notes");
  const notes =
    notesField === null ? inquiry.notes : String(notesField).trim() || null;

  await db.orm.public.RepeatInquiry.where({ id: inquiry.id }).update({
    status,
    notes,
  });

  revalidatePath("/inquiries");
  revalidatePath("/dashboard");
}

export async function markInquiryBookedAction(formData: FormData) {
  const { org } = await requireManager();
  const inquiryId = String(formData.get("inquiryId") ?? "");

  const inquiry = await db.orm.public.RepeatInquiry.where({
    id: inquiryId,
    organizationId: org.id,
  }).first();
  if (!inquiry) return;

  await db.orm.public.RepeatInquiry.where({ id: inquiry.id }).update({
    status: "booked",
  });

  revalidatePath("/inquiries");
  revalidatePath("/dashboard");
}

/**
 * One click after the host replies: record that contact happened. A booked
 * request keeps its status so the click cannot undo a closed deal.
 */
export async function markInquiryContactedAction(formData: FormData) {
  const { org } = await requireManager();
  const inquiryId = String(formData.get("inquiryId") ?? "");

  const inquiry = await db.orm.public.RepeatInquiry.where({
    id: inquiryId,
    organizationId: org.id,
  }).first();
  if (!inquiry) return;

  await db.orm.public.RepeatInquiry.where({ id: inquiry.id }).update({
    status: inquiry.status === "booked" ? "booked" : "contacted",
    lastContactedAt: new Date(),
  });

  revalidatePath("/inquiries");
  revalidatePath("/dashboard");
}
