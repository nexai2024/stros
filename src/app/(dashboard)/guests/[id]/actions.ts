"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import { sendSms } from "@/lib/sms";

export async function updateGuestCrmAction(formData: FormData) {
  const { org } = await requireManager();
  const guestId = String(formData.get("guestId") ?? "");
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const tagsRaw = String(formData.get("tags") ?? "");
  const tags = [
    ...new Set(
      tagsRaw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    ),
  ];

  const guest = await db.orm.public.Guest.where({
    id: guestId,
    organizationId: org.id,
  }).first();
  if (!guest) return;

  await db.orm.public.Guest.where({ id: guest.id }).update({ notes, tags });
  revalidatePath(`/guests/${guest.id}`);
  revalidatePath("/guests");
}

export async function generateGuestReferralCodeAction(formData: FormData) {
  const { org } = await requireManager();
  const guestId = String(formData.get("guestId") ?? "");

  const guest = await db.orm.public.Guest.where({
    id: guestId,
    organizationId: org.id,
  }).first();
  if (!guest || guest.referralCode) return;

  const prefix = (guest.firstName ?? "GUEST")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 6);
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const code = `${prefix || "REF"}${rand}`;

  await db.orm.public.Guest.where({ id: guest.id }).update({
    referralCode: code,
  });

  revalidatePath(`/guests/${guest.id}`);
}

export async function sendDirectGuestMessageAction(formData: FormData) {
  const { org } = await requireManager();
  const guestId = String(formData.get("guestId") ?? "");
  const channel = String(formData.get("channel") ?? "email");
  const subject = String(formData.get("subject") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();

  if (!body) return;

  const guest = await db.orm.public.Guest.where({
    id: guestId,
    organizationId: org.id,
  }).first();
  if (!guest) return;

  if (channel === "sms" && guest.phone) {
    await sendSms({
      to: guest.phone,
      body,
      organizationId: org.id,
      guestId: guest.id,
      sourceModule: "guest-inbox",
    });
  } else if (guest.email) {
    await sendEmail({
      to: guest.email,
      subject: subject || `Message from ${org.name}`,
      html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0f172a"><p style="white-space:pre-wrap">${body.replace(/</g, "&lt;")}</p></div>`,
      organizationId: org.id,
      guestId: guest.id,
      sourceModule: "guest-inbox",
    });
  }

  revalidatePath(`/guests/${guest.id}`);
}
