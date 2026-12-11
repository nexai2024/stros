"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/prisma/db";

export async function optOutAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  if (!token) redirect("/");

  const guest = await db.orm.public.Guest.where({
    unsubscribeToken: token,
  }).first();

  if (!guest) redirect(`/u/${token}`);

  await db.orm.public.Guest.where({ id: guest.id }).update({
    optOutAt: guest.optOutAt ?? new Date(),
  });

  revalidatePath(`/u/${token}`);
  redirect(`/u/${token}?done=1`);
}
