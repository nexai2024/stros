"use server";

import { redirect } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import {
  ensureUnsubscribeToken,
  unsubscribeUrl,
} from "@/lib/guest-token";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendCampaignAction(formData: FormData) {
  const { org } = await requireManager();

  const propertyId = String(formData.get("propertyId") ?? "");
  const subject = String(formData.get("subject") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();

  if (!propertyId || !subject || !message) {
    redirect("/campaigns?error=missing");
  }

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) redirect("/campaigns?error=missing");

  const guests = await db.orm.public.Guest.where({
    organizationId: org.id,
  }).all();

  const recipients = guests
    .filter((g) => g.email && !g.optOutAt)
    .slice(0, 200);

  let sent = 0;
  let failed = 0;

  for (const guest of recipients) {
    if (!guest.email) continue;

    const token = await ensureUnsubscribeToken(guest.id);
    const optOut = token ? unsubscribeUrl(token) : "#";
    const firstName = guest.firstName ?? "there";

    const html = `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#111">
        <p>Hi ${escapeHtml(firstName)},</p>
        <div style="white-space:pre-wrap">${escapeHtml(message)}</div>
        <p style="margin:24px 0">
          <a href="${process.env.NEXT_PUBLIC_APP_URL ?? ""}/w/${property.slug}/repeat-stay" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">Check dates at ${escapeHtml(property.name)}</a>
        </p>
        <p style="color:#888;font-size:12px;margin-top:32px">
          You get this email because you stayed with us.
          <a href="${optOut}" style="color:#888">Unsubscribe</a>.
        </p>
      </div>`;

    const result = await sendEmail({
      to: guest.email,
      subject,
      html,
      organizationId: org.id,
      guestId: guest.id,
      sourceModule: "campaign",
      replyTo: process.env.RESEND_REPLY_TO,
    });

    if (result.success) {
      sent++;
    } else {
      failed++;
    }
  }

  redirect(`/campaigns?sent=${sent}&failed=${failed}`);
}
