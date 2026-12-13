"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import { getRequestAppUrl } from "@/lib/app-url";

const ROLES = ["cohost", "cleaner"];

export async function inviteMemberAction(formData: FormData) {
  const { member, org } = await requireOwner();

  const email = String(formData.get("email") ?? "").toLowerCase().trim();
  const role = String(formData.get("role") ?? "cohost");

  if (!email.includes("@") || !ROLES.includes(role)) {
    redirect("/team?error=invalid");
  }

  // Replace any earlier pending invite for the same address.
  const previous = await db.orm.public.Invite.where({
    organizationId: org.id,
    email,
  }).all();
  for (const invite of previous) {
    if (!invite.acceptedAt) {
      await db.orm.public.Invite.where({ id: invite.id }).delete();
    }
  }

  const token = crypto.randomUUID().replace(/-/g, "");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await db.orm.public.Invite.create({
    organizationId: org.id,
    email,
    role,
    token,
    invitedBy: member.id,
    acceptedAt: null,
    expiresAt,
  });

  const link = `${await getRequestAppUrl()}/join/${token}`;
  try {
    await sendEmail({
      to: email,
      subject: `Join ${org.name} on Roomkey`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#111">
          <h2>You are invited to ${org.name}</h2>
          <p>Role: <strong>${role}</strong>. The link works for 7 days.</p>
          <p style="margin:24px 0">
            <a href="${link}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">Accept invite</a>
          </p>
          <p style="color:#888;font-size:12px">If you did not expect this, ignore the email.</p>
        </div>`,
      organizationId: org.id,
      sourceModule: "core",
    });
  } catch {
    // The link stays visible in the team list, so the invite still works.
  }

  revalidatePath("/team");
  redirect("/team?invited=1");
}

export async function cancelInviteAction(formData: FormData) {
  const { org } = await requireOwner();
  const inviteId = String(formData.get("inviteId") ?? "");

  const invite = await db.orm.public.Invite.where({
    id: inviteId,
    organizationId: org.id,
  }).first();
  if (!invite) return;

  await db.orm.public.Invite.where({ id: invite.id }).delete();
  revalidatePath("/team");
}

export async function removeMemberAction(formData: FormData) {
  const { member, org } = await requireOwner();
  const memberId = String(formData.get("memberId") ?? "");

  // Never let the last owner remove themselves.
  const target = await db.orm.public.Member.where({
    id: memberId,
    organizationId: org.id,
  }).first();
  if (!target) return;

  const members = await db.orm.public.Member.where({
    organizationId: org.id,
  }).all();
  if (target.role === "owner" && members.length === 1) return;
  if (target.id === member.id) return;

  await db.orm.public.Member.where({ id: target.id }).delete();
  revalidatePath("/team");
}
