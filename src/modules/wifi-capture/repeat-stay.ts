/**
 * wifi-capture module — repeat-stay request notifications.
 *
 * Sends the request to the host's account email and, when Twilio is set up and
 * the workspace has an alert number, a short SMS so the host can reply fast.
 */

import { db } from "@/prisma/db";
import { sendEmail } from "@/lib/messaging";
import { sendSms, smsConfigured } from "@/lib/sms";

import { getEnvAppUrl } from "@/lib/app-url";
import { emailFooter, emailHeader } from "@/lib/email-brand";

export function appUrl() {
  return getEnvAppUrl();
}

export async function getHostEmail(organizationId: string) {
  const member = await db.orm.public.Member.where({ organizationId })
    .orderBy((m) => m.createdAt.asc())
    .first();
  if (!member) return null;

  const user = await db.orm.public.User.where({ id: member.userId }).first();
  return user?.email ?? null;
}

function formatDay(date: Date | null) {
  if (!date) return "Flexible";
  return date.toISOString().slice(0, 10);
}

export async function notifyHostOfInquiry(inquiry: {
  organizationId: string;
  propertyName: string;
  name: string;
  email: string;
  phone: string | null;
  checkIn: Date | null;
  checkOut: Date | null;
  guests: number;
  message: string | null;
}) {
  const hostEmail = await getHostEmail(inquiry.organizationId);
  if (!hostEmail) return { success: false };

  const baseUrl = appUrl();
  const html = `
    <div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#111">
      ${emailHeader(baseUrl)}
      <h2>New repeat-stay request</h2>
      <p><strong>${inquiry.name}</strong> wants to come back to <strong>${inquiry.propertyName}</strong>.</p>
      <table style="border-collapse:collapse;margin:16px 0">
        <tr><td style="padding:4px 12px 4px 0;color:#666">Dates</td><td>${formatDay(inquiry.checkIn)} → ${formatDay(inquiry.checkOut)}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#666">Guests</td><td>${inquiry.guests}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#666">Email</td><td>${inquiry.email}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#666">Phone</td><td>${inquiry.phone ?? "Not given"}</td></tr>
      </table>
      ${inquiry.message ? `<p style="background:#f4f4f5;padding:12px;border-radius:8px">${inquiry.message}</p>` : ""}
      <p>Reply to this email to contact the guest. Send a Stripe invoice, Venmo or Zelle request to confirm.</p>
      ${emailFooter(baseUrl)}
    </div>`;

  const emailResult = await sendEmail({
    to: hostEmail,
    subject: `Repeat-stay request: ${inquiry.propertyName} (${formatDay(inquiry.checkIn)})`,
    html,
    organizationId: inquiry.organizationId,
    sourceModule: "wifi-capture",
  });

  // SMS is best effort: a failure must not lose the request or the email.
  if (smsConfigured()) {
    try {
      const org = await db.orm.public.Organization.where({
        id: inquiry.organizationId,
      }).first();

      if (org?.notifyPhone) {
        const dates =
          inquiry.checkIn || inquiry.checkOut
            ? `${formatDay(inquiry.checkIn)} to ${formatDay(inquiry.checkOut)}`
            : "dates flexible";
        await sendSms({
          to: org.notifyPhone,
          body: `New stay request at ${inquiry.propertyName}: ${inquiry.name}, ${dates}. Open Repeat Requests to reply.`,
          organizationId: inquiry.organizationId,
          sourceModule: "wifi-capture",
        });
      }
    } catch (error) {
      console.warn(`[wifi-capture] SMS alert failed: ${String(error)}`);
    }
  }

  return emailResult;
}
