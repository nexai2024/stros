/**
 * Messaging Gateway — single send point for all email/SMS across modules.
 * Backed by Resend (email). SMS via Twilio can be added here later.
 * All sends log to OutboundMessage for audit + bounce tracking.
 */

import { Resend } from "resend";
import { db } from "@/prisma/db";

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  organizationId: string;
  guestId?: string;
  sourceModule: string;
  replyTo?: string;
}

export async function sendEmail(opts: SendEmailOptions) {
  const from = process.env.RESEND_FROM_EMAIL ?? "noreply@mail.stros.app";

  let externalId: string | undefined;
  let status: "sent" | "failed" = "failed";
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.warn(
      `[messaging] RESEND_API_KEY is not set. Email to ${opts.to} was logged but not sent.`
    );
  } else {
    try {
      const resend = new Resend(apiKey);
      const result = await resend.emails.send({
        from,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
        ...(opts.replyTo ? { replyTo: opts.replyTo } : {}),
      });
      if (result.data?.id) {
        externalId = result.data.id;
        status = "sent";
      }
    } catch {
      status = "failed";
    }
  }

  await db.orm.public.OutboundMessage.create({
    organizationId: opts.organizationId,
    guestId: opts.guestId ?? null,
    channel: "email",
    to: opts.to,
    subject: opts.subject,
    body: opts.html,
    sourceModule: opts.sourceModule,
    status,
    externalId: externalId ?? null,
    sentAt: status === "sent" ? new Date() : null,
  });

  return { success: status === "sent" };
}
