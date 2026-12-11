"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";

export async function updateGuestNotesAction(formData: FormData) {
  const { org } = await requireManager();
  const guestId = String(formData.get("guestId") ?? "");
  const notes = String(formData.get("notes") ?? "").trim() || null;

  const guest = await db.orm.public.Guest.where({
    id: guestId,
    organizationId: org.id,
  }).first();
  if (!guest) return;

  await db.orm.public.Guest.where({ id: guest.id }).update({ notes });
  revalidatePath("/guests");
}
