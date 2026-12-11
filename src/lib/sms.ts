/**
 * SMS alerts through the Twilio REST API.
 *
 * No SDK: one form-encoded POST. Every send is logged to OutboundMessage so a
 * missing key or a bad number is visible in the message log, never a crash.
 */

import { db } from "@/prisma/db";

export function smsConfigured() {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER
  );
}

export async function sendSms({
  to,
  body,
  organizationId,
  sourceModule,
  guestId,
}: {
  to: string;
  body: string;
  organizationId: string;
  sourceModule: string;
  guestId?: string;
}) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;

  let status: "sent" | "failed" = "failed";
  let externalId: string | null = null;

  if (!sid || !token || !from) {
    console.warn(
      `[sms] Twilio is not configured. SMS to ${to} was logged but not sent.`
    );
  } else {
    try {
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${btoa(`${sid}:${token}`)}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            To: to,
            From: from,
            Body: body.slice(0, 320),
          }),
        }
      );

      const data = (await response.json().catch(() => ({}))) as {
        sid?: string;
        message?: string;
      };

      if (response.ok && data.sid) {
        status = "sent";
        externalId = data.sid;
      } else {
        console.warn(`[sms] Twilio rejected the message: ${data.message ?? response.status}`);
      }
    } catch (error) {
      console.warn(`[sms] Twilio request failed: ${String(error)}`);
    }
  }

  await db.orm.public.OutboundMessage.create({
    organizationId,
    guestId: guestId ?? null,
    channel: "sms",
    to,
    subject: null,
    body,
    sourceModule,
    status,
    externalId,
    sentAt: status === "sent" ? new Date() : null,
  });

  return { success: status === "sent" };
}
