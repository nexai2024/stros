"use server";

import { redirect } from "next/navigation";
import { db } from "@/prisma/db";
import { getCurrentUser } from "@/lib/auth";

export async function acceptInviteAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const user = await getCurrentUser();

  if (!user) redirect(`/login?next=${encodeURIComponent(`/join/${token}`)}`);

  const invite = await db.orm.public.Invite.where({ token }).first();
  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
    redirect(`/join/${token}`);
  }

  const existing = await db.orm.public.Member.where({
    organizationId: invite.organizationId,
    userId: user.id,
  }).first();

  if (!existing) {
    await db.orm.public.Member.create({
      organizationId: invite.organizationId,
      userId: user.id,
      role: invite.role,
    });
  }

  await db.orm.public.Invite.where({ id: invite.id }).update({
    acceptedAt: new Date(),
  });

  redirect("/dashboard");
}
