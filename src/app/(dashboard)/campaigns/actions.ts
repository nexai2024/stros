"use server";

import { redirect } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import { sendSms } from "@/lib/sms";
import { ensureUnsubscribeToken, unsubscribeUrl } from "@/lib/guest-token";
import { resolveOrgGuestBaseUrl } from "@/lib/guest-url";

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
  const segment = String(formData.get("segment") ?? "all");
  const tagFilter = String(formData.get("tag") ?? "").trim().toLowerCase();
  const channel = String(formData.get("channel") ?? "email"); // email | sms | both

  if (!propertyId || !subject || !message) {
    redirect("/campaigns?error=missing");
  }

  const property = await db.orm.public.Property.where({
    id: propertyId,
    organizationId: org.id,
  }).first();
  if (!property) redirect("/campaigns?error=missing");

  const [guests, stays, scans] = await Promise.all([
    db.orm.public.Guest.where({ organizationId: org.id }).all(),
    db.orm.public.Stay.where({ organizationId: org.id }).all(),
    db.orm.public.WifiScan.where({ propertyId: property.id }).all(),
  ]);

  const propertyGuestIds = new Set<string>([
    ...stays
      .filter((s) => s.propertyId === property.id && s.guestId)
      .map((s) => s.guestId as string),
    ...scans.filter((s) => s.guestId).map((s) => s.guestId as string),
  ]);

  const stayCounts = new Map<string, number>();
  for (const s of stays) {
    if (!s.guestId) continue;
    stayCounts.set(s.guestId, (stayCounts.get(s.guestId) ?? 0) + 1);
  }

  const recipients = guests
    .filter((g) => {
      if (g.optOutAt) return false;
      if (segment === "property" && !propertyGuestIds.has(g.id)) return false;
      if (segment === "repeat" && (stayCounts.get(g.id) ?? 0) < 2) return false;
      if (segment === "wifi" && g.source !== "wifi") return false;
      if (tagFilter && !g.tags.some((t) => t.toLowerCase() === tagFilter)) {
        return false;
      }
      return true;
    })
    .slice(0, 200);

  const baseOrigin = await resolveOrgGuestBaseUrl(org);
  let sent = 0;
  let failed = 0;

  for (const guest of recipients) {
    const firstName = guest.firstName ?? "there";

    if ((channel === "email" || channel === "both") && guest.email) {
      const token = await ensureUnsubscribeToken(guest.id);
      const optOut = token ? unsubscribeUrl(token) : "#";
      const html = `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#0f172a">
          <p>Hi ${escapeHtml(firstName)},</p>
          <div style="white-space:pre-wrap">${escapeHtml(message)}</div>
          <p style="margin:24px 0">
            <a href="${baseOrigin}/w/${property.slug}/repeat-stay" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">Check dates at ${escapeHtml(property.name)}</a>
          </p>
          <p style="color:#64748b;font-size:12px;margin-top:32px">
            You get this email because you stayed with us.
            <a href="${optOut}" style="color:#64748b">Unsubscribe</a>.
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
      if (result.success) sent++;
      else failed++;
    }

    if ((channel === "sms" || channel === "both") && guest.phone) {
      const smsRes = await sendSms({
        to: guest.phone,
        body: `${property.name}: Hi ${firstName}! ${message.slice(0, 200)} ${baseOrigin}/w/${property.slug}/repeat-stay`,
        organizationId: org.id,
        guestId: guest.id,
        sourceModule: "campaign-sms",
      });
      if (smsRes.success) sent++;
      else failed++;
    }
  }

  redirect(`/campaigns?sent=${sent}&failed=${failed}`);
}
