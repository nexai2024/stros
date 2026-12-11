"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";

export async function confirmBookingAction(formData: FormData) {
  const { org } = await requireManager();
  const bookingId = String(formData.get("bookingId") ?? "");

  const booking = await db.orm.public.Booking.where({
    id: bookingId,
    organizationId: org.id,
  }).first();
  if (!booking) return;

  await db.orm.public.Booking.where({ id: booking.id }).update({
    status: "confirmed",
  });

  revalidatePath("/bookings");
  revalidatePath("/calendar");
}

export async function cancelBookingAction(formData: FormData) {
  const { org } = await requireManager();
  const bookingId = String(formData.get("bookingId") ?? "");

  const booking = await db.orm.public.Booking.where({
    id: bookingId,
    organizationId: org.id,
  }).first();
  if (!booking) return;

  await db.orm.public.Booking.where({ id: booking.id }).update({
    status: "cancelled",
  });

  revalidatePath("/bookings");
  revalidatePath("/calendar");
}
