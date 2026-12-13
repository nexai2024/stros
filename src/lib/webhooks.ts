/**
 * Signed outbound webhooks (Zapier / Make / custom integrations).
 * Signs every payload with HMAC-SHA256 in the `X-Roomkey-Signature` header.
 */

import { db } from "@/prisma/db";
import { logger } from "@/lib/logger";

export const WEBHOOK_EVENTS = [
  "guest.captured",
  "inquiry.created",
  "booking.confirmed",
  "review.private_feedback",
  "guest.checked_in",
  "guest.checked_out",
  "task.issue_reported",
  "upsell.paid",
] as const;

export type WebhookEventType = (typeof WEBHOOK_EVENTS)[number];

async function signPayload(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(body)
  );
  return [...new Uint8Array(sig)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function dispatchWebhookEvent(
  organizationId: string,
  event: WebhookEventType,
  data: Record<string, unknown>
) {
  const endpoints = await db.orm.public.WebhookEndpoint.where({
    organizationId,
    isActive: true,
  }).all();

  const matching = endpoints.filter(
    (ep) => ep.events.includes(event) || ep.events.includes("*")
  );
  if (matching.length === 0) return;

  const payload = JSON.stringify({
    event,
    timestamp: new Date().toISOString(),
    data,
  });

  await Promise.all(
    matching.map(async (ep) => {
      let status = 0;
      try {
        const signature = await signPayload(ep.secret, payload);
        const res = await fetch(ep.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Roomkey-Event": event,
            "X-Roomkey-Signature": `sha256=${signature}`,
          },
          body: payload,
          signal: AbortSignal.timeout(10_000),
        });
        status = res.status;
      } catch (err) {
        logger.warn("webhooks", "Webhook delivery failed", {
          endpointId: ep.id,
          event,
          err,
        });
        status = 0;
      }

      await db.orm.public.WebhookEndpoint.where({ id: ep.id }).update({
        lastStatus: status,
        lastTriggeredAt: new Date(),
      });
    })
  );
}
